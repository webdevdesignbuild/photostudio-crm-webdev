import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { updateRequestStatus } from '@/server/controllers/sharing.controller.js';

export const dynamic = 'force-dynamic';
export const PUT = createNextHandler({ middlewares: studioAuth, handler: updateRequestStatus });
