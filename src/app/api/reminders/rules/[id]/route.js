import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { updateReminderRule, deleteReminderRule } from '@/server/controllers/reminder.controller.js';

export const dynamic = 'force-dynamic';
export const PUT = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: updateReminderRule });
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: deleteReminderRule });
