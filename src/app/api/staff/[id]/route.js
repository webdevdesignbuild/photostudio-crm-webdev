import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getStaffById, updateStaff, deleteStaff } from '@/server/controllers/staff.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getStaffById });
export const PUT = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: updateStaff });
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: deleteStaff });
