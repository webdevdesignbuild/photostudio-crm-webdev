import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getExpenseById, updateExpense, deleteExpense } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getExpenseById });
export const PUT = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager', 'photographer']), handler: updateExpense });
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: deleteExpense });
