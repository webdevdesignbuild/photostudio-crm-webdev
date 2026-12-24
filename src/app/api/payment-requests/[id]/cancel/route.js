import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { cancelPaymentRequest } from '@/server/controllers/paymentRequest.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: cancelPaymentRequest });
