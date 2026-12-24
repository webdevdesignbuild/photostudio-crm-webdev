import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getNextEmployeeCode } from '@/server/controllers/staff.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getNextEmployeeCode });
