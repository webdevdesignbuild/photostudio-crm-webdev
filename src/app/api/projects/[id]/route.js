import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getProjectById, updateProject, deleteProject } from '@/server/controllers/project.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getProjectById });
export const PUT = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: updateProject });
export const DELETE = createNextHandler({ middlewares: studioRole(['owner', 'admin']), handler: deleteProject });
