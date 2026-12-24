import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getPaymentRequestById } from '@/server/controllers/paymentRequest.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getPaymentRequestById });
