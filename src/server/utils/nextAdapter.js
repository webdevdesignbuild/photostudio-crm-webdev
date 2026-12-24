import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import {
    requireAuth,
    requireStudio,
    requireRole,
    requireSaasAdmin,
    requireActiveSubscription,
} from '../middleware/auth.js';

export const authOnly = [requireAuth];
export const studioAuth = [requireAuth, requireStudio, requireActiveSubscription];
export const studioAuthNoSub = [requireAuth, requireStudio];
export const studioRole = (roles) => [requireAuth, requireStudio, requireActiveSubscription, requireRole(roles)];
export const studioRoleNoSub = (roles) => [requireAuth, requireStudio, requireRole(roles)];
export const saasAuth = [requireAuth, requireSaasAdmin];

function buildNextResponse(res) {
    const headers = new Headers(res._headers);
    if (res._jsonBody !== undefined) {
        return NextResponse.json(res._jsonBody, {
            status: res._status,
            headers,
        });
    }
    if (res._chunks.length > 0) {
        const body = res._chunks.map((c) => (Buffer.isBuffer(c) ? c.toString('utf8') : String(c))).join('');
        return new NextResponse(body, {
            status: res._status,
            headers,
        });
    }
    return new NextResponse(null, {
        status: res._status,
        headers,
    });
}

async function parseRequestBody(request, method) {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        return {};
    }
    const contentLength = request.headers.get('content-length');
    if (contentLength === '0') {
        return {};
    }
    try {
        const text = await request.text();
        if (!text || !text.trim()) return {};
        return JSON.parse(text);
    } catch {
        const err = new Error('Invalid JSON request body');
        err.status = 400;
        throw err;
    }
}

/**
 * Adapts existing Express-style `(req, res)` controllers and middlewares
 * into Next.js App Router Route Handlers `(request, context) => NextResponse`.
 */
export function createNextHandler({ middlewares = [], handler, mapParams = null }) {
    return async function nextRouteHandler(request, context) {
        try {
            const method = (request.method || 'GET').toUpperCase();
            const rawParams = context?.params ? await context.params : {};
            const params = { ...rawParams };
            if (typeof mapParams === 'function') {
                mapParams(params);
            }

            const query = {};
            const searchParams = request.nextUrl?.searchParams || new URL(request.url).searchParams;
            for (const [key, value] of searchParams.entries()) {
                query[key] = value;
            }

            const headers = {};
            request.headers.forEach((value, key) => {
                headers[key.toLowerCase()] = value;
            });

            const body = await parseRequestBody(request, method);

            const req = {
                method,
                headers,
                query,
                params,
                body,
                originalUrl: `${request.nextUrl?.pathname || ''}${request.nextUrl?.search || ''}`,
                url: request.url,
            };

            const res = {
                _status: 200,
                _headers: {},
                _jsonBody: undefined,
                _chunks: [],
                _ended: false,
                status(code) {
                    this._status = code;
                    return this;
                },
                setHeader(name, value) {
                    this._headers[name] = String(value);
                    return this;
                },
                header(name, value) {
                    this._headers[name] = String(value);
                    return this;
                },
                json(payload) {
                    this._jsonBody = payload;
                    this._ended = true;
                    return this;
                },
                send(payload) {
                    if (typeof payload === 'object' && payload !== null && !Buffer.isBuffer(payload)) {
                        return this.json(payload);
                    }
                    if (payload !== undefined) {
                        this._chunks.push(payload);
                    }
                    this._ended = true;
                    return this;
                },
                write(chunk) {
                    if (chunk !== undefined) {
                        this._chunks.push(chunk);
                    }
                    return true;
                },
                end(chunk) {
                    if (chunk !== undefined) {
                        this._chunks.push(chunk);
                    }
                    this._ended = true;
                    return this;
                },
            };

            for (const mw of middlewares) {
                let nextCalled = false;
                let nextErr = null;
                await mw(req, res, (err) => {
                    nextCalled = true;
                    if (err) nextErr = err;
                });
                if (nextErr) throw nextErr;
                if (res._ended || !nextCalled) {
                    return buildNextResponse(res);
                }
            }

            await handler(req, res);
            return buildNextResponse(res);
        } catch (err) {
            if (err instanceof ZodError || err?.name === 'ZodError') {
                return NextResponse.json(
                    {
                        error: err.errors?.[0]?.message || 'Validation failed',
                        details: (err.errors || []).map((e) => ({
                            path: e.path.join('.'),
                            message: e.message,
                        })),
                    },
                    { status: 400 }
                );
            }
            console.error('API Route Error:', err);
            const status = err.status || err.statusCode || 500;
            return NextResponse.json(
                { error: err.message || 'Internal Server Error' },
                { status }
            );
        }
    };
}
