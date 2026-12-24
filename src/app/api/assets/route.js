import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getAssets, createAsset } from '@/server/controllers/asset.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getAssets });
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: createAsset });
