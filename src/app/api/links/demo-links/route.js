import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { addDemoLinksForEvent } from '@/server/controllers/link.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager', 'photographer', 'editor']), handler: addDemoLinksForEvent });
