import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { exportStudioData } from '@/server/controllers/report.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: exportStudioData });
