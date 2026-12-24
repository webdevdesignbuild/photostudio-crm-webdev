import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { sendTestReminder } from '@/server/controllers/reminder.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: sendTestReminder });
