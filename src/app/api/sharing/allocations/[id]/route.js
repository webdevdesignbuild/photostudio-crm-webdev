import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { updateAllocation, deleteAllocation } from '@/server/controllers/sharing.controller.js';

export const dynamic = 'force-dynamic';
export const PUT = createNextHandler({ middlewares: studioAuth, handler: updateAllocation });
export const DELETE = createNextHandler({ middlewares: studioAuth, handler: deleteAllocation });
