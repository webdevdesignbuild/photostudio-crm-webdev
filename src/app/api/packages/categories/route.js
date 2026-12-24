import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getCategories } from '@/server/controllers/package.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getCategories });
