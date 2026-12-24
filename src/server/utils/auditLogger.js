import { prisma } from '../prisma.js';
export async function logAudit(params) {
    try {
        await prisma.auditLog.create({
            data: {
                studioId: params.studioId || null,
                actorUserId: params.actorUserId || null,
                action: params.action,
                entityType: params.entityType,
                entityId: params.entityId,
                beforeJson: params.before ? JSON.stringify(params.before) : null,
                afterJson: params.after ? JSON.stringify(params.after) : null,
            },
        });
    }
    catch (error) {
        console.error('Failed to create audit log entry:', error);
    }
}
