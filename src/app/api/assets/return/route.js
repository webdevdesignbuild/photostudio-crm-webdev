import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { returnAsset } from '@/server/controllers/asset.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager', 'photographer']), handler: returnAsset });
