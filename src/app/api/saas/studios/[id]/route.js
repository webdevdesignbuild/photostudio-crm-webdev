import { createNextHandler, saasAuth } from '@/server/utils/nextAdapter.js';
import { getStudioById, updateStudio } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: saasAuth, handler: getStudioById });
export const PUT = createNextHandler({ middlewares: saasAuth, handler: updateStudio });
