import { createNextHandler } from '@/server/utils/nextAdapter.js';
import { login } from '@/server/controllers/auth.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ handler: login });
