import { createNextHandler } from '@/server/utils/nextAdapter.js';
import { registerStudio } from '@/server/controllers/auth.controller.js';

export const dynamic = 'force-dynamic';
export const POST = createNextHandler({ handler: registerStudio });
