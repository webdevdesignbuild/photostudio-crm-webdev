import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getLinksForEvent } from '@/server/controllers/link.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getLinksForEvent });
