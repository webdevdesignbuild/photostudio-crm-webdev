import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getStaffList, createStaff } from '@/server/controllers/staff.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getStaffList });
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: createStaff });
