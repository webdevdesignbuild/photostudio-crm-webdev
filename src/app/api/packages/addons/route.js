import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getAddonsController, updateAddonsController } from '@/server/controllers/package.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getAddonsController });
export const PUT = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: updateAddonsController });
