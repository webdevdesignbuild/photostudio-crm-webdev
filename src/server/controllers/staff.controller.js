import { z } from 'zod';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { getStudioInitials, generateNextEmployeeCode } from '../utils/codeGenerator.js';
import { getGlobalSkills, addGlobalSkills } from '../services/skill.service.js';
import { isValidEmail, isValidPhone } from '../utils/validation.js';
import { appCache } from '../utils/cache.js';

const createStaffSchema = z.object({
    name: z.string().min(2, 'Staff name is required'),
    employeeCode: z.string().optional(),
    phone: z.string().optional().nullable().refine(
        (val) => !val || !val.trim() || isValidPhone(val),
        { message: 'Invalid phone number format. Must be a valid 10-digit Indian phone or 7-15 digits international number.' }
    ),
    email: z.string().trim().optional().nullable().refine(
        (val) => !val || !val.trim() || isValidEmail(val),
        { message: 'Invalid email address format (e.g. crew@studio.com).' }
    ),
    skills: z.string().optional(),
    notes: z.string().optional(),
    status: z.enum(['active', 'inactive']).default('active'),
});

const updateStaffSchema = createStaffSchema.partial();

export async function getStaffList(req, res) {
    const studioId = req.studioId;
    const { status = 'active', search } = req.query;

    const cacheKey = `staff:${studioId}:${status}:${search || ''}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    const whereClause = { studioId };
    if (status !== 'all') {
        whereClause.status = status;
    }
    if (search) {
        const q = String(search).trim();
        whereClause.OR = [
            { name: { contains: q } },
            { employeeCode: { contains: q } },
            { skills: { contains: q } },
            { email: { contains: q } },
        ];
    }

    const staff = await prisma.staffProfile.findMany({
        where: whereClause,
        include: {
            projectTeam: {
                include: {
                    projectEvent: {
                        include: { project: true },
                    },
                },
                orderBy: { projectEvent: { eventDate: 'desc' } },
                take: 5,
            },
            assetAllocations: {
                where: { status: { in: ['reserved', 'checked_out'] } },
                include: { asset: true },
            },
        },
        orderBy: { name: 'asc' },
    });

    appCache.set(cacheKey, staff, 600);
    return res.json(staff);
}

export async function getStaffById(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;

    const staff = await prisma.staffProfile.findFirst({
        where: { id, studioId },
        include: {
            user: { select: { id: true, email: true, systemRole: true } },
            projectTeam: {
                include: {
                    projectEvent: {
                        include: {
                            project: { include: { client: true } },
                        },
                    },
                },
                orderBy: { projectEvent: { eventDate: 'desc' } },
            },
            assetAllocations: {
                include: { asset: true, projectEvent: true },
                orderBy: { checkoutAt: 'desc' },
            },
        },
    });

    if (!staff) {
        return res.status(404).json({ error: 'Staff member not found in this studio' });
    }

    appCache.set(cacheKey, staff, 600);
    return res.json(staff);
}

export async function getNextEmployeeCode(req, res) {
    const studioId = req.studioId;

    const studio = await prisma.studio.findUnique({
        where: { id: studioId },
        select: { name: true },
    });

    const prefix = getStudioInitials(studio?.name);

    const existingStaff = await prisma.staffProfile.findMany({
        where: { studioId },
        select: { employeeCode: true },
    });

    const nextCode = generateNextEmployeeCode(prefix, existingStaff);
    return res.json({ nextCode, prefix, studioName: studio?.name || 'Studio' });
}

export async function getSkills(req, res) {
    try {
        const skills = await getGlobalSkills();
        return res.json({ skills });
    } catch (err) {
        console.error('Failed to get global skills:', err);
        return res.status(500).json({ error: 'Failed to retrieve skills directory' });
    }
}

export async function addSkill(req, res) {
    try {
        const raw = req.body?.skill || req.body?.skills;
        if (!raw) {
            return res.status(400).json({ error: 'Skill or skills array is required' });
        }
        const updated = await addGlobalSkills(raw);
        return res.json({ skills: updated });
    } catch (err) {
        console.error('Failed to add global skill:', err);
        return res.status(500).json({ error: 'Failed to persist new skill' });
    }
}

export async function createStaff(req, res) {
    const studioId = req.studioId;
    const data = createStaffSchema.parse(req.body);

    let employeeCode = data.employeeCode?.trim();
    if (!employeeCode) {
        const studio = await prisma.studio.findUnique({
            where: { id: studioId },
            select: { name: true },
        });
        const prefix = getStudioInitials(studio?.name);
        const existingStaff = await prisma.staffProfile.findMany({
            where: { studioId },
            select: { employeeCode: true },
        });
        employeeCode = generateNextEmployeeCode(prefix, existingStaff);
    } else {
        employeeCode = employeeCode.toUpperCase();
        const existing = await prisma.staffProfile.findFirst({
            where: { studioId, employeeCode },
        });
        if (existing) {
            return res.status(400).json({ error: `Employee code "${employeeCode}" already exists in this studio.` });
        }
    }

    const staff = await prisma.staffProfile.create({
        data: {
            studioId,
            name: data.name,
            employeeCode,
            phone: data.phone || null,
            email: data.email || null,
            skills: data.skills || null,
            notes: data.notes || null,
            status: data.status,
        },
    });

    if (data.skills) {
        try {
            await addGlobalSkills(data.skills);
        } catch (skillErr) {
            console.warn('Could not auto-sync new skills on staff create:', skillErr.message);
        }
    }

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'STAFF_CREATED',
        entityType: 'StaffProfile',
        entityId: staff.id,
        after: { name: staff.name, code: staff.employeeCode },
    });

    appCache.invalidateStudio(studioId);
    appCache.invalidate(`staff:${studioId}`);
    return res.status(201).json(staff);
}

export async function updateStaff(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const data = updateStaffSchema.parse(req.body);

    const existing = await prisma.staffProfile.findFirst({
        where: { id, studioId },
    });

    if (!existing) {
        return res.status(404).json({ error: 'Staff profile not found' });
    }

    const updated = await prisma.staffProfile.update({
        where: { id },
        data: {
            name: data.name ?? existing.name,
            employeeCode: data.employeeCode ?? existing.employeeCode,
            phone: data.phone ?? existing.phone,
            email: data.email ?? existing.email,
            skills: data.skills ?? existing.skills,
            notes: data.notes ?? existing.notes,
            status: data.status ?? existing.status,
        },
    });

    if (data.skills) {
        try {
            await addGlobalSkills(data.skills);
        } catch (skillErr) {
            console.warn('Could not auto-sync new skills on staff update:', skillErr.message);
        }
    }

    logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'STAFF_UPDATED',
        entityType: 'StaffProfile',
        entityId: updated.id,
        before: existing,
        after: updated,
    }).catch((err) => console.error('Failed to log staff update audit:', err));

    appCache.invalidateStudio(studioId);
    return res.json(updated);
}

export async function deleteStaff(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;

    const existing = await prisma.staffProfile.findFirst({
        where: { id, studioId },
    });
    if (!existing) {
        return res.status(404).json({ error: 'Staff profile not found' });
    }

    // Cascading hard delete: unlink allocations, delete project team assignments, delete staff record from MySQL
    await prisma.$transaction(async (tx) => {
        // 1. Unlink asset allocations assigned to this staff profile
        await tx.assetAllocation.updateMany({
            where: { staffProfileId: id },
            data: { staffProfileId: null },
        });

        // 2. Unlink shared resource allocations
        await tx.sharedResourceAllocation.updateMany({
            where: { staffProfileId: id },
            data: { staffProfileId: null },
        });

        // 3. Delete event team member assignments
        await tx.projectTeam.deleteMany({
            where: { staffProfileId: id },
        });

        // 4. Hard delete the staff profile
        await tx.staffProfile.delete({
            where: { id },
        });
    });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'STAFF_DELETED',
        entityType: 'StaffProfile',
        entityId: id,
        before: { name: existing.name, employeeCode: existing.employeeCode },
    });

    appCache.invalidateStudio(studioId);
    appCache.invalidate(`staff:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    return res.json({ message: 'Staff member deleted permanently from database' });
}
