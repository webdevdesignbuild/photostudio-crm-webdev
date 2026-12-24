import { createNextHandler, studioRoleNoSub } from '@/server/utils/nextAdapter.js';
import { getMyStudioSubscription } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioRoleNoSub(['owner', 'admin']), handler: getMyStudioSubscription });
