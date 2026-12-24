import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { recordClientPayment } from '@/server/controllers/finance.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: recordClientPayment });
