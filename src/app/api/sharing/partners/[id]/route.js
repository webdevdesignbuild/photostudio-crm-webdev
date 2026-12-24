import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getPartnerById, updatePartner, deletePartner } from '@/server/controllers/sharing.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getPartnerById });
export const PUT = createNextHandler({ middlewares: studioAuth, handler: updatePartner });
export const DELETE = createNextHandler({ middlewares: studioAuth, handler: deletePartner });
