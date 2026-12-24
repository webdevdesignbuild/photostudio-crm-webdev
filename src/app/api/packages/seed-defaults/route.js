import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { seedRecommendedPackages } from '@/server/controllers/package.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: seedRecommendedPackages });
