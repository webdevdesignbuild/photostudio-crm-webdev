import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getClientById, updateClient, archiveClient } from '@/server/controllers/client.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getClientById });
export const PUT = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: updateClient });
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: archiveClient });
