import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { updateSharingPayment, deleteSharingPayment } from '@/server/controllers/sharing.controller.js';

export const dynamic = 'force-dynamic';
export const PUT = createNextHandler({ middlewares: studioAuth, handler: updateSharingPayment });
export const DELETE = createNextHandler({ middlewares: studioAuth, handler: deleteSharingPayment });
