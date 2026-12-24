import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getSharingRequests, createSharingRequest } from '@/server/controllers/sharing.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getSharingRequests });
export const POST = createNextHandler({ middlewares: studioAuth, handler: createSharingRequest });
