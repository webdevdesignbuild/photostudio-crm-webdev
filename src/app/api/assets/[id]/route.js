import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getAssetById, updateAsset, deleteAsset } from '@/server/controllers/asset.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getAssetById });
export const PUT = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: updateAsset });
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: deleteAsset });
