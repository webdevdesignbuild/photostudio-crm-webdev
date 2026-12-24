import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getClients, createClient } from '@/server/controllers/client.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getClients });
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: createClient });
