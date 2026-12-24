import { createNextHandler, saasAuth } from '@/server/utils/nextAdapter.js';
import { getPlans, createPlan } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: saasAuth, handler: getPlans });
export const POST = createNextHandler({ middlewares: saasAuth, handler: createPlan });
