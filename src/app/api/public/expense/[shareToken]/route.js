import { createNextHandler } from '@/server/utils/nextAdapter.js';
import { getPublicExpenseShare } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ handler: getPublicExpenseShare });
