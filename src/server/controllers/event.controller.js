import { z } from 'zod';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { startOfDay, endOfDay } from 'date-fns';
import { isValidPhone } from '../utils/validation.js';
import { appCache } from '../utils/cache.js';
const addEventSchema = z.object({
    projectId: z.string().min(1),
    eventType: z.string().min(1),
    eventDate: z.string(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    venueName: z.string().optional(),
    venueAddress: z.string().optional(),
    mapUrl: z.string().optional(),
    contactName: z.string().optional(),
    contactPhone: z.string().optional().nullable().refine((val) => !val || !val.trim() || isValidPhone(val), {
        message: 'Invalid contact phone number format.',
    }),
    notes: z.string().optional(),
    status: z.string().default('scheduled'),
});
const assignStaffSchema = z.object({
    staffProfileId: z.string().min(1),
    role: z.string().default('lead_photographer'),
    notes: z.string().optional(),
    allowDoubleBooking: z.boolean().default(false),
    overrideReason: z.string().optional(),
});
const allocateAssetSchema = z.object({
    assetId: z.string().min(1),
    staffProfileId: z.string().optional(),
    expectedReturnAt: z.string().optional(),
    notes: z.string().optional(),
    allowConflict: z.boolean().default(false),
    overrideReason: z.string().optional(),
});
export async function getCalendarEvents(req, res) {
    const studioId = req.studioId;
    const { start, end } = req.query;

    const cacheKey = `calendar:${studioId}:${start || ''}:${end || ''}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }
    const whereClause = { studioId };
    if (start && end) {
        whereClause.eventDate = {
            gte: new Date(start),
            lte: new Date(end),
        };
    }
    const events = await prisma.projectEvent.findMany({
        where: whereClause,
        include: {
            project: {
                include: {
                    client: {
                        select: { id: true, name: true, phone: true },
                    },
                },
            },
            projectTeam: {
                include: {
                    staffProfile: true,
                },
            },
            assetAllocations: {
                include: {
                    asset: true,
                },
            },
            projectLinks: true,
        },
        orderBy: { eventDate: 'asc' },
    });
    appCache.set(cacheKey, events, 600);
    return res.json(events);
}
export async function getEventById(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const event = await prisma.projectEvent.findFirst({
        where: { id, studioId },
        include: {
            project: {
                include: { client: true },
            },
            projectTeam: {
                include: { staffProfile: true },
            },
            assetAllocations: {
                include: { asset: true, staffProfile: true },
            },
            projectLinks: {
                orderBy: { createdAt: 'desc' },
            },
        },
    });
    if (!event) {
        return res.status(404).json({ error: 'Shoot event not found' });
    }
    return res.json(event);
}
export async function createEvent(req, res) {
    const studioId = req.studioId;
    const data = addEventSchema.parse(req.body);
    const project = await prisma.project.findFirst({
        where: { id: data.projectId, studioId },
    });
    if (!project) {
        return res.status(404).json({ error: 'Project not found' });
    }
    const event = await prisma.projectEvent.create({
        data: {
            studioId,
            projectId: data.projectId,
            eventType: data.eventType,
            eventDate: new Date(data.eventDate),
            startTime: data.startTime || null,
            endTime: data.endTime || null,
            venueName: data.venueName || null,
            venueAddress: data.venueAddress || null,
            mapUrl: data.mapUrl || null,
            contactName: data.contactName || null,
            contactPhone: data.contactPhone || null,
            notes: data.notes || null,
            status: data.status,
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'EVENT_CREATED',
        entityType: 'ProjectEvent',
        entityId: event.id,
        after: { eventType: event.eventType, eventDate: event.eventDate },
    });
    appCache.invalidate(`calendar:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    appCache.invalidate(`projects:${studioId}`);
    return res.status(201).json(event);
}
export async function updateEventStatus(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const { status, notes } = req.body;
    const event = await prisma.projectEvent.findFirst({
        where: { id, studioId },
    });
    if (!event) {
        return res.status(404).json({ error: 'Event not found' });
    }
    const updated = await prisma.projectEvent.update({
        where: { id },
        data: {
            status,
            ...(notes !== undefined ? { notes } : {}),
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'EVENT_STATUS_UPDATED',
        entityType: 'ProjectEvent',
        entityId: id,
        before: { status: event.status },
        after: { status: updated.status },
    });
    appCache.invalidate(`calendar:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    appCache.invalidate(`projects:${studioId}`);
    return res.json(updated);
}
/**
 * Check for scheduling conflicts (double bookings) for a staff member or asset on a given event date
 */
export async function checkSchedulingConflicts(req, res) {
    const studioId = req.studioId;
    const { eventId, staffProfileId, assetId } = req.query;
    if (!eventId) {
        return res.status(400).json({ error: 'eventId query parameter is required' });
    }
    const targetEvent = await prisma.projectEvent.findFirst({
        where: { id: eventId, studioId },
    });
    if (!targetEvent) {
        return res.status(404).json({ error: 'Target event not found' });
    }
    const targetDayStart = startOfDay(targetEvent.eventDate);
    const targetDayEnd = endOfDay(targetEvent.eventDate);
    const conflicts = [];
    // Check staff collision
    if (staffProfileId) {
        const overlappingAssignments = await prisma.projectTeam.findMany({
            where: {
                studioId,
                staffProfileId: staffProfileId,
                projectEventId: { not: targetEvent.id },
                projectEvent: {
                    eventDate: {
                        gte: targetDayStart,
                        lte: targetDayEnd,
                    },
                    status: { notIn: ['cancelled'] },
                },
            },
            include: {
                projectEvent: {
                    include: { project: true },
                },
                staffProfile: true,
            },
        });
        for (const assignment of overlappingAssignments) {
            conflicts.push({
                type: 'STAFF_COLLISION',
                name: assignment.staffProfile.name,
                details: `${assignment.staffProfile.name} is already booked for "${assignment.projectEvent.eventType}" on project "${assignment.projectEvent.project.name}" on the same date.`,
                existingEvent: assignment.projectEvent,
            });
        }
    }
    // Check asset collision
    if (assetId) {
        const overlappingAllocations = await prisma.assetAllocation.findMany({
            where: {
                studioId,
                assetId: assetId,
                projectEventId: { not: targetEvent.id },
                status: { in: ['reserved', 'checked_out'] },
                projectEvent: {
                    eventDate: {
                        gte: targetDayStart,
                        lte: targetDayEnd,
                    },
                    status: { notIn: ['cancelled'] },
                },
            },
            include: {
                projectEvent: {
                    include: { project: true },
                },
                asset: true,
            },
        });
        for (const alloc of overlappingAllocations) {
            conflicts.push({
                type: 'ASSET_COLLISION',
                name: `${alloc.asset.make} ${alloc.asset.model} (${alloc.asset.assetCode})`,
                details: `Asset "${alloc.asset.assetCode}" is already reserved for event "${alloc.projectEvent.eventType}" on the same day.`,
                existingEvent: alloc.projectEvent,
            });
        }
    }
    return res.json({
        hasConflicts: conflicts.length > 0,
        conflicts,
    });
}
/**
 * Assign staff member to shoot with collision check & audit override
 */
export async function assignStaffToEvent(req, res) {
    const studioId = req.studioId;
    const { id: eventId } = req.params;
    const data = assignStaffSchema.parse(req.body);
    const event = await prisma.projectEvent.findFirst({
        where: { id: eventId, studioId },
    });
    if (!event) {
        return res.status(404).json({ error: 'Event not found' });
    }
    // Check collision
    const targetDayStart = startOfDay(event.eventDate);
    const targetDayEnd = endOfDay(event.eventDate);
    const existingAssignment = await prisma.projectTeam.findFirst({
        where: {
            studioId,
            staffProfileId: data.staffProfileId,
            projectEventId: { not: event.id },
            projectEvent: {
                eventDate: { gte: targetDayStart, lte: targetDayEnd },
                status: { notIn: ['cancelled'] },
            },
        },
        include: {
            projectEvent: { include: { project: true } },
            staffProfile: true,
        },
    });
    if (existingAssignment && !data.allowDoubleBooking) {
        return res.status(409).json({
            error: 'Double-booking conflict detected',
            conflict: {
                staffName: existingAssignment.staffProfile.name,
                existingEvent: existingAssignment.projectEvent.eventType,
                existingProject: existingAssignment.projectEvent.project.name,
            },
            message: 'This staff member is already assigned to another shoot on this date. Use allowDoubleBooking=true with an override reason to proceed.',
        });
    }
    const existingOnThisEvent = await prisma.projectTeam.findUnique({
        where: {
            projectEventId_staffProfileId: {
                projectEventId: eventId,
                staffProfileId: data.staffProfileId,
            },
        },
        include: { staffProfile: true },
    });
    if (existingOnThisEvent) {
        return res.status(400).json({
            error: `${existingOnThisEvent.staffProfile?.name || 'Staff member'} is already assigned to this shoot event.`,
        });
    }
    const teamMember = await prisma.projectTeam.upsert({
        where: {
            projectEventId_staffProfileId: {
                projectEventId: eventId,
                staffProfileId: data.staffProfileId,
            },
        },
        update: {
            role: data.role,
            notes: data.notes || (data.overrideReason ? `Override note: ${data.overrideReason}` : undefined),
        },
        create: {
            studioId,
            projectEventId: eventId,
            staffProfileId: data.staffProfileId,
            role: data.role,
            notes: data.notes || (data.overrideReason ? `Override note: ${data.overrideReason}` : undefined),
            assignmentStatus: 'assigned',
        },
        include: { staffProfile: true },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'STAFF_ASSIGNED_TO_EVENT',
        entityType: 'ProjectTeam',
        entityId: teamMember.id,
        after: {
            eventId,
            staffName: teamMember.staffProfile.name,
            role: data.role,
            overrideReason: data.overrideReason,
        },
    });
    return res.status(201).json(teamMember);
}
export async function removeStaffFromEvent(req, res) {
    const studioId = req.studioId;
    const { id: eventId, staffId } = req.params;
    await prisma.projectTeam.deleteMany({
        where: {
            studioId,
            projectEventId: eventId,
            staffProfileId: staffId,
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'STAFF_REMOVED_FROM_EVENT',
        entityType: 'ProjectTeam',
        entityId: `${eventId}_${staffId}`,
    });
    return res.json({ message: 'Staff removed from event assignment' });
}
export async function allocateAssetToEvent(req, res) {
    const studioId = req.studioId;
    const { id: eventId } = req.params;
    const data = allocateAssetSchema.parse(req.body);
    const event = await prisma.projectEvent.findFirst({
        where: { id: eventId, studioId },
    });
    if (!event) {
        return res.status(404).json({ error: 'Event not found' });
    }
    const asset = await prisma.asset.findFirst({
        where: { id: data.assetId, studioId },
    });
    if (!asset) {
        return res.status(404).json({ error: 'Asset not found in this studio' });
    }
    if (asset.status === 'maintenance' || asset.status === 'damaged' || asset.status === 'retired') {
        if (!data.allowConflict) {
            return res.status(400).json({
                error: `Asset is currently marked as "${asset.status}". Cannot allocate without override.`,
            });
        }
    }
    // Conflict check with other reservations on same date
    const targetDayStart = startOfDay(event.eventDate);
    const targetDayEnd = endOfDay(event.eventDate);
    const existingAlloc = await prisma.assetAllocation.findFirst({
        where: {
            studioId,
            assetId: data.assetId,
            projectEventId: { not: event.id },
            status: { in: ['reserved', 'checked_out'] },
            projectEvent: {
                eventDate: { gte: targetDayStart, lte: targetDayEnd },
                status: { notIn: ['cancelled'] },
            },
        },
        include: {
            projectEvent: { include: { project: true } },
        },
    });
    if (existingAlloc && !data.allowConflict) {
        return res.status(409).json({
            error: 'Equipment conflict detected',
            message: `Asset ${asset.assetCode} is already allocated to event "${existingAlloc.projectEvent.eventType}". Use allowConflict=true with an override reason to force allocation.`,
        });
    }
    const allocation = await prisma.assetAllocation.create({
        data: {
            studioId,
            assetId: data.assetId,
            projectEventId: eventId,
            staffProfileId: data.staffProfileId || null,
            expectedReturnAt: data.expectedReturnAt ? new Date(data.expectedReturnAt) : null,
            status: 'reserved',
            notes: data.notes || (data.overrideReason ? `Override note: ${data.overrideReason}` : null),
        },
        include: {
            asset: true,
            staffProfile: true,
        },
    });
    // Update asset status
    await prisma.asset.update({
        where: { id: asset.id },
        data: { status: 'reserved' },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'ASSET_ALLOCATED_TO_EVENT',
        entityType: 'AssetAllocation',
        entityId: allocation.id,
        after: { assetCode: asset.assetCode, eventId },
    });
    return res.status(201).json(allocation);
}

export async function removeAssetFromEvent(req, res) {
    const studioId = req.studioId;
    const { id: eventId, allocationId } = req.params;
    const alloc = await prisma.assetAllocation.findFirst({
        where: { id: allocationId, projectEventId: eventId, studioId },
        include: { asset: true },
    });
    if (alloc) {
        await prisma.assetAllocation.delete({
            where: { id: allocationId },
        });
        const otherAllocs = await prisma.assetAllocation.findFirst({
            where: { assetId: alloc.assetId, status: { in: ['reserved', 'checked_out'] } },
        });
        if (!otherAllocs && alloc.asset.status === 'reserved') {
            await prisma.asset.update({
                where: { id: alloc.assetId },
                data: { status: 'available' },
            });
        }
        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'ASSET_REMOVED_FROM_EVENT',
            entityType: 'AssetAllocation',
            entityId: allocationId,
        });
    }
    return res.json({ message: 'Asset allocation removed' });
}
