import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { removeAssetFromEvent } from '@/server/controllers/event.controller.js';

export const dynamic = 'force-dynamic';
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: removeAssetFromEvent });
