import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { assignStaffToEvent } from '@/server/controllers/event.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: assignStaffToEvent });
