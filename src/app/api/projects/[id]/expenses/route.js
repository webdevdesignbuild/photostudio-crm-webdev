import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getProjectExpenses } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({
    middlewares: studioAuth,
    mapParams: (p) => { p.projectId = p.id; },
    handler: getProjectExpenses,
});
