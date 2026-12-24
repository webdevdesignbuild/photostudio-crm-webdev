import { createNextHandler, saasAuth } from '@/server/utils/nextAdapter.js';
import { getSaasOverview } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: saasAuth, handler: getSaasOverview });
