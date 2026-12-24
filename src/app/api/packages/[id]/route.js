import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getPackageById, updatePackage, deletePackage } from '@/server/controllers/package.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getPackageById });
export const PUT = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: updatePackage });
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: deletePackage });
