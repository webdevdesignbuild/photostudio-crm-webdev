import { createNextHandler } from '@/server/utils/nextAdapter.js';
import { ping } from '@/server/controllers/auth.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ handler: ping });
