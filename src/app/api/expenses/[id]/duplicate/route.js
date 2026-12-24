import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { duplicateExpense } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager', 'photographer']), handler: duplicateExpense });
