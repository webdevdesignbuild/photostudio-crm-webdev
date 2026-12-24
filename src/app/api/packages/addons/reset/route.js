import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { resetAddonsController } from '@/server/controllers/package.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: resetAddonsController });
