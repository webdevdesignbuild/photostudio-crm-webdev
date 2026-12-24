import { describe, it, expect, vi } from 'vitest';
import { z } from 'zod';
import { createNextHandler } from '../utils/nextAdapter.js';

function makeNextRequest({ method = 'GET', url = 'http://localhost:3000/api/test', headers = {}, body = null } = {}) {
    const u = new URL(url);
    const headerMap = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    return {
        method,
        url,
        nextUrl: u,
        headers: {
            get: (k) => headerMap.get(k.toLowerCase()) || null,
            forEach: (cb) => headerMap.forEach((v, k) => cb(v, k)),
        },
        text: async () => (body !== null ? JSON.stringify(body) : ''),
    };
}

describe('Next.js App Router API Adapter', () => {
    it('passes query, params, mapParams, and JSON body to Express-style controllers', async () => {
        const handler = createNextHandler({
            mapParams: (p) => {
                p.projectId = p.id;
            },
            handler: (req, res) => {
                return res.status(201).json({
                    projectId: req.params.projectId,
                    filter: req.query.status,
                    title: req.body.title,
                });
            },
        });

        const req = makeNextRequest({
            method: 'POST',
            url: 'http://localhost:3000/api/projects/prj-99/expenses?status=active',
            headers: { 'content-type': 'application/json' },
            body: { title: 'Camera Rental' },
        });
        const response = await handler(req, { params: { id: 'prj-99' } });
        const json = await response.json();

        expect(response.status).toBe(201);
        expect(json).toEqual({
            projectId: 'prj-99',
            filter: 'active',
            title: 'Camera Rental',
        });
    });

    it('stops execution when middleware responds early without calling next()', async () => {
        const controllerSpy = vi.fn();
        const blockMiddleware = (req, res) => {
            return res.status(401).json({ error: 'Unauthorized' });
        };

        const handler = createNextHandler({
            middlewares: [blockMiddleware],
            handler: controllerSpy,
        });

        const response = await handler(makeNextRequest(), {});
        const json = await response.json();

        expect(response.status).toBe(401);
        expect(json.error).toBe('Unauthorized');
        expect(controllerSpy).not.toHaveBeenCalled();
    });

    it('formats Zod validation errors into 400 JSON responses', async () => {
        const schema = z.object({ amount: z.number().positive() });
        const handler = createNextHandler({
            handler: (req, res) => {
                schema.parse(req.body);
                return res.json({ ok: true });
            },
        });

        const req = makeNextRequest({
            method: 'POST',
            body: { amount: -10 },
        });
        const response = await handler(req, {});
        const json = await response.json();

        expect(response.status).toBe(400);
        expect(json.error).toBeTruthy();
        expect(Array.isArray(json.details)).toBe(true);
    });

    it('supports CSV streaming write() and end() responses with custom headers', async () => {
        const handler = createNextHandler({
            handler: (req, res) => {
                res.setHeader('Content-Type', 'text/csv; charset=utf-8');
                res.setHeader('Content-Disposition', 'attachment; filename="test.csv"');
                res.write('\uFEFF');
                res.write('Name,Amount\r\nTest,100');
                return res.end();
            },
        });

        const response = await handler(makeNextRequest(), {});
        const text = await response.text();

        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toContain('text/csv');
        expect(text).toContain('Name,Amount');
    });
});
