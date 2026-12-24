import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { deleteExpenseCategory } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: deleteExpenseCategory });
