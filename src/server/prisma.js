import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;

export const prisma =
    globalForPrisma.__photostudio_prisma ||
    new PrismaClient({
        log: process.env.DEBUG_PRISMA === 'true' ? ['query', 'error', 'warn'] : ['error', 'warn'],
    });

globalForPrisma.__photostudio_prisma = prisma;

// Eager database connection & keep-alive to prevent stale idle socket disconnects on remote MySQL
const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';
if (process.env.NODE_ENV !== 'test' && !isBuildPhase) {
    if (!globalForPrisma.__photostudio_prisma_heartbeat) {
        globalForPrisma.__photostudio_prisma_heartbeat = true;
        prisma.$connect().then(() => {
            console.log('[DB] Remote MySQL connection initialized and active.');
        }).catch((err) => {
            console.warn('[DB] Initial connection deferred, will connect on demand:', err.message);
        });

        // Periodic heartbeat every 25 seconds keeps Hostinger MySQL TCP connections permanently alive
        setInterval(async () => {
            try {
                await prisma.$queryRaw`SELECT 1`;
            } catch (err) {
                console.warn('[DB Heartbeat] Stale connection detected, reconnecting...', err.message);
                await prisma.$connect().catch(() => {});
            }
        }, 25 * 1000).unref();
    }
}

export default prisma;
