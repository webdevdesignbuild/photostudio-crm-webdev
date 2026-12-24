import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getProjects, createProject } from '@/server/controllers/project.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getProjects });
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: createProject });
