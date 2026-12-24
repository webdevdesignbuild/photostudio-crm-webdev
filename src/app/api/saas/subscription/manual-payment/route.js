import { createNextHandler, studioRoleNoSub } from '@/server/utils/nextAdapter.js';
import { submitStudioManualPayment } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRoleNoSub(['owner', 'admin']), handler: submitStudioManualPayment });
