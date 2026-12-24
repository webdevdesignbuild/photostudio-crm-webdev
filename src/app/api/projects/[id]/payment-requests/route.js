import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getPaymentRequests } from '@/server/controllers/paymentRequest.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({
    middlewares: studioAuth,
    handler: (req, res) => {
        req.query.projectId = req.params.id;
        return getPaymentRequests(req, res);
    },
});
