import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { deleteProjectLink } from '@/server/controllers/link.controller.js';

export const dynamic = 'force-dynamic';
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: deleteProjectLink });
