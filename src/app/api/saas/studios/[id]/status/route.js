import { createNextHandler, saasAuth } from '@/server/utils/nextAdapter.js';
import { updateStudioStatus } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const PATCH = createNextHandler({ middlewares: saasAuth, handler: updateStudioStatus });
