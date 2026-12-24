import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getSharingRequestById, updateSharingRequest, deleteSharingRequest } from '@/server/controllers/sharing.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getSharingRequestById });
export const PUT = createNextHandler({ middlewares: studioAuth, handler: updateSharingRequest });
export const DELETE = createNextHandler({ middlewares: studioAuth, handler: deleteSharingRequest });
