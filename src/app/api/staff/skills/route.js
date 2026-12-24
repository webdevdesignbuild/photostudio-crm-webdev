import { createNextHandler, studioAuth, studioRole } from '@/server/utils/nextAdapter.js';
import { getSkills, addSkill } from '@/server/controllers/staff.controller.js';

export const dynamic = 'force-dynamic';
export const GET = createNextHandler({ middlewares: studioAuth, handler: getSkills });
export const POST = createNextHandler({ middlewares: studioRole(['owner', 'admin', 'manager']), handler: addSkill });
