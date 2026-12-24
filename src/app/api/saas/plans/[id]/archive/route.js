import { createNextHandler, saasAuth } from '@/server/utils/nextAdapter.js';
import { archivePlan } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const PATCH = createNextHandler({ middlewares: saasAuth, handler: archivePlan });
