import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getPartners, createPartner } from '@/server/controllers/sharing.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getPartners });
export const POST = createNextHandler({ middlewares: studioAuth, handler: createPartner });
