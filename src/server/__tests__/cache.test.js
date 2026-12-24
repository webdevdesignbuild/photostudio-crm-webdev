import { describe, it, expect, beforeEach } from 'vitest';
import { appCache } from '../utils/cache.js';

describe('High-Performance MemoryCache Engine', () => {
    beforeEach(() => {
        appCache.clear();
    });

    it('should store and retrieve data with TTL', () => {
        appCache.set('test:key', { message: 'hello' }, 10);
        const val = appCache.get('test:key');
        expect(val).toEqual({ message: 'hello' });
    });

    it('should return undefined for non-existent keys', () => {
        const val = appCache.get('non_existent');
        expect(val).toBeUndefined();
    });

    it('should delete keys specifically', () => {
        appCache.set('test:del', 123, 10);
        expect(appCache.get('test:del')).toBe(123);
        appCache.del('test:del');
        expect(appCache.get('test:del')).toBeUndefined();
    });

    it('should invalidate cache by pattern prefix', () => {
        appCache.set('projects:studio-1:all', [{ id: 1 }], 60);
        appCache.set('projects:studio-1:active', [{ id: 2 }], 60);
        appCache.set('projects:studio-2:all', [{ id: 3 }], 60);
        appCache.set('clients:studio-1:all', [{ id: 4 }], 60);

        // Invalidate only studio-1 projects
        appCache.invalidate('projects:studio-1');

        expect(appCache.get('projects:studio-1:all')).toBeUndefined();
        expect(appCache.get('projects:studio-1:active')).toBeUndefined();
        // Studio-2 projects and studio-1 clients should remain intact
        expect(appCache.get('projects:studio-2:all')).toEqual([{ id: 3 }]);
        expect(appCache.get('clients:studio-1:all')).toEqual([{ id: 4 }]);
    });

    it('should compute and cache using getOrSet', async () => {
        let computeCount = 0;
        const fetchFn = async () => {
            computeCount++;
            return { computeResult: 42 };
        };

        const res1 = await appCache.getOrSet('test:getOrSet', fetchFn, 60);
        expect(res1).toEqual({ computeResult: 42 });
        expect(computeCount).toBe(1);

        // Second call should return cached value without running fetchFn
        const res2 = await appCache.getOrSet('test:getOrSet', fetchFn, 60);
        expect(res2).toEqual({ computeResult: 42 });
        expect(computeCount).toBe(1);
    });

    it('should flush all keys on clear', () => {
        appCache.set('a', 1, 60);
        appCache.set('b', 2, 60);
        appCache.clear();
        expect(appCache.get('a')).toBeUndefined();
        expect(appCache.get('b')).toBeUndefined();
    });

    it('should invalidate all cache keys belonging to a specific studio', () => {
        appCache.set('clients:studio-xyz:all', [{ id: 1 }], 60);
        appCache.set('projects:studio-xyz:active', [{ id: 2 }], 60);
        appCache.set('dashboard:studio-xyz', { revenue: 500 }, 60);
        appCache.set('clients:studio-abc:all', [{ id: 3 }], 60);

        appCache.invalidateStudio('studio-xyz');

        expect(appCache.get('clients:studio-xyz:all')).toBeUndefined();
        expect(appCache.get('projects:studio-xyz:active')).toBeUndefined();
        expect(appCache.get('dashboard:studio-xyz')).toBeUndefined();
        expect(appCache.get('clients:studio-abc:all')).toEqual([{ id: 3 }]);
    });

    it('should invalidate auth:session entries containing the target studioId while preserving unrelated sessions', () => {
        appCache.set(
            'auth:session:user-1',
            {
                user: { id: 'user-1' },
                memberships: [{ studioId: 'studio-xyz', role: 'owner' }],
            },
            60
        );
        appCache.set(
            'auth:session:user-2',
            {
                user: { id: 'user-2' },
                memberships: [{ studioId: 'studio-abc', role: 'owner' }],
            },
            60
        );

        appCache.invalidateStudio('studio-xyz');

        expect(appCache.get('auth:session:user-1')).toBeUndefined();
        expect(appCache.get('auth:session:user-2')).toEqual({
            user: { id: 'user-2' },
            memberships: [{ studioId: 'studio-abc', role: 'owner' }],
        });
    });
});
