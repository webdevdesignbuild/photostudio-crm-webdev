import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getExpenseCategories, createExpenseCategory } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getExpenseCategories });
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: createExpenseCategory });
