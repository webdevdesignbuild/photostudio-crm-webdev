import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { reverseClientPayment } from '@/server/controllers/finance.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: reverseClientPayment });
