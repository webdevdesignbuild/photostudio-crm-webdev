import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { triggerManualReminderRun } from '@/server/controllers/reminder.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: triggerManualReminderRun });
