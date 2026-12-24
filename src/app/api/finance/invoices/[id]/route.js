import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { getInvoiceById } from '@/server/controllers/finance.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: getInvoiceById });
