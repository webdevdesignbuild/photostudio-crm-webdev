import { createNextHandler, studioRole } from '@/server/utils/nextAdapter.js';
import { getReminderRules, createReminderRule } from '@/server/controllers/reminder.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: getReminderRules });
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: createReminderRule });
