import { createNextHandler, saasAuth } from '@/server/utils/nextAdapter.js';
import { getPlatformSettingsHandler, updatePlatformSettingsHandler } from '@/server/controllers/saas.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: saasAuth, handler: getPlatformSettingsHandler });
export const PUT = createNextHandler({ middlewares: saasAuth, handler: updatePlatformSettingsHandler });
