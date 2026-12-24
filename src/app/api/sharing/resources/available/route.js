import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getAvailableResources } from '@/server/controllers/sharing.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getAvailableResources });
