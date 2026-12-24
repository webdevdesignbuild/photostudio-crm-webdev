import { createNextHandler, studioAuthNoSub, studioRoleNoSub } from '@/server/utils/nextAdapter.js';
import { getStudioSettings, updateStudioSettings } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuthNoSub, handler: getStudioSettings });
export const PUT = createNextHandler({ middlewares: studioRoleNoSub(['owner', 'admin']), handler: updateStudioSettings });
