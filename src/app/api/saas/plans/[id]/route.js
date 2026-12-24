import { createNextHandler, saasAuth } from '@/server/utils/nextAdapter.js';
import { updatePlan } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const PUT = createNextHandler({ middlewares: saasAuth, handler: updatePlan });
