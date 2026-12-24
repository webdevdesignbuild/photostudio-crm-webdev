import { createNextHandler } from '@/server/utils/nextAdapter.js';
import { getPublicPlans } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ handler: getPublicPlans });
