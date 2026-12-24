import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getPackages, createPackage } from '@/server/controllers/package.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getPackages });
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: createPackage });
