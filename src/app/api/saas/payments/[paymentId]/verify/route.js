import { createNextHandler, saasAuth } from '@/server/utils/nextAdapter.js';
import { handlePaymentVerification } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: saasAuth, handler: handlePaymentVerification });
