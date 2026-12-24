import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { exportExpensesCsv } from '@/server/controllers/expense.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: exportExpensesCsv });
