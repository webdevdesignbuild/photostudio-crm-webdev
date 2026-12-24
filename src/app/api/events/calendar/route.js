import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { getCalendarEvents } from '@/server/controllers/event.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getCalendarEvents });
