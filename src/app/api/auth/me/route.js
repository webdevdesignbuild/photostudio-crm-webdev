import { createNextHandler, authOnly } from '@/server/utils/nextAdapter.js';
import { me } from '@/server/controllers/auth.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: authOnly, handler: me });
