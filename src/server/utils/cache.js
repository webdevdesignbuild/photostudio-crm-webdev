/**
 * Lightweight, high-performance in-memory cache for PhotoStudio OS
 * Features:
 * - Configurable TTL per key
 * - Pattern-based invalidation (e.g. invalidate('studio:sub:*'))
 * - Automatic eviction of expired items
 */
class MemoryCache {
    constructor() {
        this.cache = new Map();
    }

    /**
     * Get value from cache. Returns undefined if missing or expired.
     */
    get(key) {
        const item = this.cache.get(key);
        if (!item) return undefined;

        if (Date.now() > item.expiresAt) {
            this.cache.delete(key);
            return undefined;
        }

        return item.value;
    }

    /**
     * Store a value in cache with a TTL (in seconds)
     */
    set(key, value, ttlSeconds = 60) {
        this.cache.set(key, {
            value,
            expiresAt: Date.now() + (ttlSeconds * 1000),
        });
        return value;
    }

    /**
     * Helper to get existing or compute and cache
     */
    async getOrSet(key, fetchFn, ttlSeconds = 60) {
        const cached = this.get(key);
        if (cached !== undefined) {
            return cached;
        }

        const freshValue = await fetchFn();
        this.set(key, freshValue, ttlSeconds);
        return freshValue;
    }

    /**
     * Delete a specific key
     */
    del(key) {
        return this.cache.delete(key);
    }

    /**
     * Invalidate by prefix or wildcard (e.g. 'saas:*' or 'auth:me:*')
     */
    invalidate(pattern) {
        if (!pattern) {
            this.cache.clear();
            return;
        }

        const prefix = pattern.replace(/\*$/, '');
        for (const key of this.cache.keys()) {
            if (key.startsWith(prefix) || key.includes(prefix)) {
                this.cache.delete(key);
            }
        }
    }

    /**
     * Invalidate all cache keys belonging to a specific studio,
     * including cached auth sessions for users belonging to that studio.
     */
    invalidateStudio(studioId) {
        if (!studioId) return;
        for (const [key, entry] of this.cache.entries()) {
            if (key.includes(studioId)) {
                this.cache.delete(key);
                continue;
            }
            if (
                key.startsWith('auth:session:') &&
                Array.isArray(entry?.value?.memberships) &&
                entry.value.memberships.some((m) => m.studioId === studioId)
            ) {
                this.cache.delete(key);
            }
        }
    }

    /**
     * Flush all cache
     */
    clear() {
        this.cache.clear();
    }
}

// Global cache instance (persisted in globalThis for serverless warm execution)
const globalForCache = globalThis;
export const appCache = globalForCache.__photostudio_cache || new MemoryCache();
globalForCache.__photostudio_cache = appCache;

export default appCache;
