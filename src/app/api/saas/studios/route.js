import { createNextHandler, saasAuth } from '@/server/utils/nextAdapter.js';
import { getStudios, createStudio } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: saasAuth, handler: getStudios });
export const POST = createNextHandler({ middlewares: saasAuth, handler: createStudio });
