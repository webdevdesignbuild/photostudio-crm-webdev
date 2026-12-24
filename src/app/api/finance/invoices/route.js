import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { getInvoices, createInvoice } from '@/server/controllers/finance.controller.js';

export const dynamic = 'force-dynamic';
const financeAuth = studioRole(['owner', 'admin', 'manager']);
export const GET = createNextHandler({ middlewares: financeAuth, handler: getInvoices });
export const POST = createNextHandler({ middlewares: financeAuth, handler: createInvoice });
