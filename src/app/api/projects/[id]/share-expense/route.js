import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { createExpenseShare } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({
    middlewares: studioRole(['owner', 'admin', 'manager']),
    mapParams: (p) => { p.projectId = p.id; },
    handler: createExpenseShare,
});
