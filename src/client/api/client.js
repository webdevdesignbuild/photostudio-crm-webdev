const API_BASE = '/api';

// In-memory client-side response cache
const clientCache = new Map();
// In-flight GET request deduplication (Request Coalescing)
const inFlightRequests = new Map();
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes (invalidated instantly on mutations)
const STORAGE_CACHE_PREFIX = 'ps_cache:';
const MAX_STORAGE_ENTRY_CHARS = 180000;

function readStorageCache(cacheKey) {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.sessionStorage.getItem(`${STORAGE_CACHE_PREFIX}${cacheKey}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Date.now() < parsed.expiresAt) {
            return parsed;
        }
        window.sessionStorage.removeItem(`${STORAGE_CACHE_PREFIX}${cacheKey}`);
    } catch {
        // ignore storage errors
    }
    return null;
}

function writeStorageCache(cacheKey, entry) {
    if (typeof window === 'undefined') return;
    try {
        const serialized = JSON.stringify(entry);
        if (serialized.length <= MAX_STORAGE_ENTRY_CHARS) {
            window.sessionStorage.setItem(`${STORAGE_CACHE_PREFIX}${cacheKey}`, serialized);
        }
    } catch {
        // ignore quota/serialization errors
    }
}

function clearStorageCache(pattern = null) {
    if (typeof window === 'undefined') return;
    try {
        const keysToRemove = [];
        for (let i = 0; i < window.sessionStorage.length; i++) {
            const k = window.sessionStorage.key(i);
            if (!k || !k.startsWith(STORAGE_CACHE_PREFIX)) continue;
            if (!pattern || k.includes(pattern)) {
                keysToRemove.push(k);
            }
        }
        keysToRemove.forEach((k) => window.sessionStorage.removeItem(k));
    } catch {
        // ignore storage errors
    }
}

/**
 * Invalidate cached endpoints
 * @param {string} [pattern] - Optional URL pattern to invalidate (e.g. '/clients', '/projects'). If omitted, clears all cache.
 */
export function invalidateCache(pattern = null) {
    if (!pattern) {
        clientCache.clear();
        clearStorageCache(null);
        return;
    }
    for (const key of clientCache.keys()) {
        if (key.includes(pattern)) {
            clientCache.delete(key);
        }
    }
    clearStorageCache(pattern);
}

export async function apiRequest(endpoint, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const token = localStorage.getItem('photostudio_token');
    const activeStudioId = localStorage.getItem('photostudio_active_studio_id');
    const cacheKey = `${method}:${activeStudioId || 'no-studio'}:${endpoint}`;

    // 1. Return from memory or sessionStorage cache if GET and not force-refreshed
    if (method === 'GET' && !options.forceRefresh) {
        let cached = clientCache.get(cacheKey);
        if (!cached || Date.now() >= cached.expiresAt) {
            const persisted = readStorageCache(cacheKey);
            if (persisted) {
                clientCache.set(cacheKey, persisted);
                cached = persisted;
            }
        }
        if (cached && Date.now() < cached.expiresAt) {
            return cached.data;
        }

        // Return ongoing in-flight request if already in progress (Deduplication)
        if (inFlightRequests.has(cacheKey)) {
            return inFlightRequests.get(cacheKey);
        }
    }

    const executeFetch = async () => {
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers,
        };
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        if (activeStudioId) {
            headers['x-studio-id'] = activeStudioId;
        }

        try {
            const response = await fetch(`${API_BASE}${endpoint}`, {
                ...options,
                headers,
            });

            const contentType = response.headers.get('content-type');
            let data = null;
            if (contentType && contentType.includes('application/json')) {
                data = await response.json();
            } else {
                data = await response.text();
            }

            if (!response.ok) {
                // Auto-retry cold start / idle connection drops for login seamlessly
                const retryCount = options._retryCount || 0;
                if (response.status >= 500 && retryCount < 3 && endpoint.includes('/auth/login')) {
                    const delay = 500 * (retryCount + 1);
                    await new Promise((resolve) => setTimeout(resolve, delay));
                    return apiRequest(endpoint, {
                        ...options,
                        _retryCount: retryCount + 1,
                    });
                }

                if (response.status === 401) {
                    invalidateCache();
                    if (!window.location.pathname.includes('/login')) {
                        localStorage.removeItem('photostudio_token');
                        window.sessionStorage?.removeItem('photostudio_auth_snapshot');
                        window.location.href = '/login';
                    }
                }
                let errorMessage = `Request failed with status ${response.status}`;
                if (typeof data === 'object' && data !== null) {
                    errorMessage = data.error || data.message || errorMessage;
                } else if (typeof data === 'string' && data.trim().length > 0 && !data.includes('<!DOCTYPE')) {
                    errorMessage = data.trim();
                }
                throw new Error(errorMessage);
            }

            // 2. Cache successful GET response in memory & sessionStorage
            if (method === 'GET' && !endpoint.includes('/auth/ping')) {
                const ttl = options.cacheTtlMs || DEFAULT_CACHE_TTL_MS;
                const entry = {
                    data,
                    expiresAt: Date.now() + ttl,
                };
                clientCache.set(cacheKey, entry);
                writeStorageCache(cacheKey, entry);
            }

            // 3. Auto-invalidate relevant cache when mutations occur (POST, PUT, PATCH, DELETE)
            if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
                // Extract root resource segment (e.g. '/clients', '/projects', '/finance', '/saas')
                const segments = endpoint.split('?')[0].split('/').filter(Boolean);
                const rootResource = segments[0] ? `/${segments[0]}` : '';
                if (rootResource) {
                    invalidateCache(rootResource);
                    // Also invalidate reports/dashboard when related entities are modified
                    if (['/clients', '/projects', '/finance', '/events', '/packages', '/sharing', '/expenses', '/payment-requests'].includes(rootResource)) {
                        invalidateCache('/reports');
                        if (['/expenses', '/payment-requests', '/finance'].includes(rootResource)) {
                            invalidateCache('/projects');
                            invalidateCache('/finance');
                        }
                        if (rootResource === '/sharing') {
                            invalidateCache('/clients');
                            invalidateCache('/projects');
                        }
                    }
                } else {
                    invalidateCache();
                }
            }

            return data;
        } catch (err) {
            const retryCount = options._retryCount || 0;
            if (retryCount < 3 && endpoint.includes('/auth/login')) {
                const delay = 500 * (retryCount + 1);
                await new Promise((resolve) => setTimeout(resolve, delay));
                return apiRequest(endpoint, {
                    ...options,
                    _retryCount: retryCount + 1,
                });
            }
            throw err;
        } finally {
            inFlightRequests.delete(cacheKey);
        }
    };

    if (method === 'GET') {
        const promise = executeFetch();
        inFlightRequests.set(cacheKey, promise);
        return promise;
    }

    return executeFetch();
}

export const api = {
    get: (url, options = {}) => apiRequest(url, { method: 'GET', ...options }),
    post: (url, body, options = {}) =>
        apiRequest(url, { method: 'POST', body: body ? JSON.stringify(body) : undefined, ...options }),
    put: (url, body, options = {}) =>
        apiRequest(url, { method: 'PUT', body: body ? JSON.stringify(body) : undefined, ...options }),
    patch: (url, body, options = {}) =>
        apiRequest(url, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined, ...options }),
    delete: (url, options = {}) => apiRequest(url, { method: 'DELETE', ...options }),
    invalidateCache,
    clearCache: () => invalidateCache(),
};
