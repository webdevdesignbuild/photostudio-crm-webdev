import { createNextHandler, studioAuth } from '@/server/utils/nextAdapter.js';
import { updateEventStatus } from '@/server/controllers/event.controller.js';

export const dynamic = 'force-dynamic';
export const PATCH = createNextHandler({ middlewares: studioAuth, handler: updateEventStatus });
