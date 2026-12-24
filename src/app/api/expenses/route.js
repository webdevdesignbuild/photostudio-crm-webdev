import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getExpenses, createExpense } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getExpenses });
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager', 'photographer']), handler: createExpense });
