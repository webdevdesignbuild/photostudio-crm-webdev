import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { updateLinkStatus } from '@/server/controllers/link.controller.js';

export const dynamic = 'force-dynamic';
export const PATCH = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager', 'editor']), handler: updateLinkStatus });
