import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { recordSharingPayment } from '@/server/controllers/sharing.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({
    middlewares: studioAuth,
    mapParams: (p) => { p.requestId = p.id; },
    handler: recordSharingPayment,
});
