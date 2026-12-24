import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { revokeExpenseShare } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const DELETE = createNextHandler({
    middlewares: studioRole(['owner', 'admin', 'manager']),
    mapParams: (p) => { p.projectId = p.id; p.id = p.shareId; },
    handler: revokeExpenseShare,
});
