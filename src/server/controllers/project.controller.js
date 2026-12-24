import { z } from 'zod';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { Prisma } from '@prisma/client';
import { isValidPhone } from '../utils/validation.js';
import { appCache } from '../utils/cache.js';
const createProjectSchema = z.object({
    clientId: z.string().min(1, 'Client is required'),
    name: z.string().min(2, 'Project name is required'),
    projectCode: z.string().optional().nullable(),
    projectType: z.string().default('wedding'),
    isShared: z.boolean().optional().default(false),
    packageId: z.string().optional().nullable(),
    packageName: z.string().optional().nullable(),
    quotedAmount: z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/).transform(Number)]).default(0),
    bookingDate: z.string().optional().nullable(),
    status: z.enum([
        'enquiry',
        'quoted',
        'confirmed',
        'scheduled',
        'in_progress',
        'editing',
        'selection_pending',
        'final_delivered',
        'completed',
        'cancelled',
    ]).default('enquiry'),
    notes: z.string().optional().nullable(),
    events: z.array(z.object({
        eventType: z.string().min(1),
        eventDate: z.string(),
        startTime: z.string().optional().nullable(),
        endTime: z.string().optional().nullable(),
        venueName: z.string().optional().nullable(),
        venueAddress: z.string().optional().nullable(),
        mapUrl: z.string().optional().nullable(),
        contactName: z.string().optional().nullable(),
        contactPhone: z.string().optional().nullable().refine((val) => !val || !val.trim() || isValidPhone(val), {
            message: 'Invalid contact phone number format.',
        }),
        notes: z.string().optional().nullable(),
    })).optional().nullable(),
});
const updateProjectSchema = createProjectSchema.partial();
export async function getProjects(req, res) {
    const studioId = req.studioId;
    const { status, clientId, search, page = '1', limit = '50' } = req.query;

    const cacheKey = `projects:${studioId}:${status || 'all'}:${clientId || 'all'}:${search || ''}:${page}:${limit}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }
    const whereClause = { studioId };
    if (status && status !== 'all') {
        whereClause.status = status;
    }
    if (clientId) {
        whereClause.clientId = clientId;
    }
    if (search) {
        const q = String(search).trim();
        whereClause.OR = [
            { name: { contains: q } },
            { projectCode: { contains: q } },
            { client: { name: { contains: q } } },
        ];
    }
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const take = parseInt(limit, 10);
    const [projects, total] = await Promise.all([
        prisma.project.findMany({
            where: whereClause,
            include: {
                client: {
                    select: { id: true, name: true, phone: true, email: true, clientCode: true, clientType: true, partnerStudioId: true },
                },
                package: {
                    select: { id: true, name: true, price: true, deliverables: true, durationDays: true },
                },
                projectEvents: {
                    orderBy: { eventDate: 'asc' },
                    select: {
                        id: true,
                        eventType: true,
                        eventDate: true,
                        startTime: true,
                        endTime: true,
                        venueName: true,
                        venueAddress: true,
                        status: true,
                        notes: true,
                        projectTeam: {
                            select: { id: true },
                        },
                        projectLinks: {
                            select: {
                                id: true,
                                linkType: true,
                                label: true,
                                url: true,
                                selectionDeadline: true,
                                status: true,
                                addedBy: true,
                                createdAt: true,
                            },
                        },
                    },
                },
                invoices: {
                    select: {
                        id: true,
                        totalAmount: true,
                        status: true,
                        clientPayments: {
                            where: { status: 'confirmed' },
                            select: { amount: true },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
            skip,
            take,
        }),
        prisma.project.count({ where: whereClause }),
    ]);
    const formatted = projects.map((p) => {
        let totalBilled = 0;
        let totalPaid = 0;
        for (const inv of p.invoices) {
            totalBilled += Number(inv.totalAmount);
            for (const pay of inv.clientPayments) {
                totalPaid += Number(pay.amount);
            }
        }
        return {
            ...p,
            metrics: {
                totalEvents: p.projectEvents.length,
                totalBilled,
                totalPaid,
                outstandingBalance: Math.max(0, totalBilled - totalPaid),
            },
        };
    });
    const responseData = {
        data: formatted,
        pagination: {
            total,
            page: parseInt(page, 10),
            limit: take,
            totalPages: Math.ceil(total / take),
        },
    };
    appCache.set(cacheKey, responseData, 600);
    return res.json(responseData);
}
export async function getProjectById(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const project = await prisma.project.findFirst({
        where: { id, studioId },
        include: {
            client: true,
            package: true,
            projectEvents: {
                include: {
                    projectLinks: { orderBy: { createdAt: 'desc' } },
                    projectTeam: {
                        include: { staffProfile: true },
                    },
                    assetAllocations: {
                        include: { asset: true, staffProfile: true },
                    },
                },
                orderBy: { eventDate: 'asc' },
            },
            invoices: {
                include: {
                    invoiceItems: true,
                    clientPayments: {
                        orderBy: { paymentDate: 'desc' },
                    },
                },
                orderBy: { issueDate: 'desc' },
            },
            clientPayments: {
                orderBy: { paymentDate: 'desc' },
            },
        },
    });
    if (!project) {
        return res.status(404).json({ error: 'Project not found' });
    }
    let totalBilled = 0;
    let totalPaid = 0;
    for (const inv of project.invoices) {
        totalBilled += Number(inv.totalAmount);
        for (const pay of inv.clientPayments) {
            if (pay.status === 'confirmed') {
                totalPaid += Number(pay.amount);
            }
        }
    }
    return res.json({
        ...project,
        metrics: {
            totalBilled,
            totalPaid,
            outstandingBalance: Math.max(0, totalBilled - totalPaid),
        },
    });
}
export async function createProject(req, res) {
    const studioId = req.studioId;
    const data = createProjectSchema.parse(req.body);
    // Validate client belongs to studio
    const client = await prisma.client.findFirst({
        where: { id: data.clientId, studioId },
    });
    if (!client) {
        return res.status(404).json({ error: 'Client does not exist in this studio' });
    }
    // Generate projectCode if not provided, e.g. PRJ-2026-004
    let projectCode = data.projectCode?.trim();
    if (!projectCode) {
        const year = new Date().getFullYear();
        const count = await prisma.project.count({ where: { studioId } });
        projectCode = `PRJ-${year}-${String(count + 1).padStart(3, '0')}`;
    }
    const existing = await prisma.project.findFirst({
        where: { studioId, projectCode },
    });
    if (existing) {
        return res.status(400).json({ error: `Project code "${projectCode}" already exists.` });
    }

    // Link package if provided and verified to belong to this studio
    let validatedPackageId = null;
    let finalPackageName = data.packageName || null;
    if (data.packageId) {
        const pkg = await prisma.package.findFirst({
            where: { id: data.packageId, studioId },
        });
        if (pkg) {
            validatedPackageId = pkg.id;
            if (!finalPackageName) {
                finalPackageName = pkg.name;
            }
        }
    }

    const isShared = data.isShared !== undefined ? data.isShared : (client.clientType === 'shared_resource');

    const project = await prisma.project.create({
        data: {
            studioId,
            clientId: data.clientId,
            packageId: validatedPackageId,
            projectCode,
            name: data.name,
            projectType: data.projectType,
            isShared,
            packageName: finalPackageName,
            quotedAmount: new Prisma.Decimal(data.quotedAmount),
            status: data.status,
            bookingDate: data.bookingDate ? new Date(data.bookingDate) : new Date(),
            notes: data.notes || null,
            createdBy: req.user?.name,
            projectEvents: data.events && data.events.length > 0 ? {
                create: data.events.map((e) => ({
                    studioId,
                    eventType: e.eventType,
                    eventDate: new Date(e.eventDate),
                    startTime: e.startTime || null,
                    endTime: e.endTime || null,
                    venueName: e.venueName || null,
                    venueAddress: e.venueAddress || null,
                    mapUrl: e.mapUrl || null,
                    contactName: e.contactName || null,
                    contactPhone: e.contactPhone || null,
                    notes: e.notes || null,
                    status: 'scheduled',
                })),
            } : undefined,
        },
        include: {
            client: true,
            projectEvents: true,
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'PROJECT_CREATED',
        entityType: 'Project',
        entityId: project.id,
        after: { name: project.name, projectCode: project.projectCode },
    });
    appCache.invalidate(`projects:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    appCache.invalidate(`clients:${studioId}`);
    return res.status(201).json(project);
}
export async function updateProject(req, res) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;
        const data = updateProjectSchema.parse(req.body);

        const existing = await prisma.project.findFirst({
            where: { id, studioId },
            select: {
                id: true,
                name: true,
                projectType: true,
                packageId: true,
                packageName: true,
                quotedAmount: true,
                status: true,
                notes: true,
                bookingDate: true,
            },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Project not found' });
        }

        // Direct atomic update including full relation projections for instant UI consumption
        const updated = await prisma.project.update({
            where: { id },
            data: {
                name: data.name !== undefined ? data.name : existing.name,
                projectType: data.projectType !== undefined ? data.projectType : existing.projectType,
                packageId: data.packageId !== undefined ? data.packageId : existing.packageId,
                packageName: data.packageName !== undefined ? data.packageName : existing.packageName,
                quotedAmount: data.quotedAmount !== undefined ? new Prisma.Decimal(data.quotedAmount) : existing.quotedAmount,
                status: data.status !== undefined ? data.status : existing.status,
                notes: data.notes !== undefined ? (data.notes || null) : existing.notes,
                bookingDate: data.bookingDate !== undefined ? (data.bookingDate ? new Date(data.bookingDate) : null) : existing.bookingDate,
            },
            include: {
                client: {
                    select: { id: true, name: true, phone: true, email: true, clientCode: true, clientType: true, partnerStudioId: true },
                },
                package: {
                    select: { id: true, name: true, price: true, deliverables: true, durationDays: true },
                },
                projectEvents: {
                    orderBy: { eventDate: 'asc' },
                    select: {
                        id: true,
                        eventType: true,
                        eventDate: true,
                        startTime: true,
                        endTime: true,
                        venueName: true,
                        venueAddress: true,
                        status: true,
                        notes: true,
                        projectTeam: { select: { id: true } },
                        projectLinks: { select: { id: true } },
                    },
                },
                invoices: {
                    select: {
                        id: true,
                        totalAmount: true,
                        status: true,
                        clientPayments: {
                            where: { status: 'confirmed' },
                            select: { amount: true },
                        },
                    },
                },
            },
        });

        let totalBilled = 0;
        let totalPaid = 0;
        for (const inv of updated.invoices) {
            totalBilled += Number(inv.totalAmount);
            for (const pay of inv.clientPayments) {
                totalPaid += Number(pay.amount);
            }
        }

        const formatted = {
            ...updated,
            metrics: {
                totalEvents: updated.projectEvents.length,
                totalBilled,
                totalPaid,
                outstandingBalance: Math.max(0, totalBilled - totalPaid),
            },
        };

        // Non-blocking background audit log to prevent network roundtrip delay
        logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'PROJECT_UPDATED',
            entityType: 'Project',
            entityId: updated.id,
            before: existing,
            after: updated,
        }).catch((err) => console.error('Failed to log project update audit:', err));

        appCache.invalidateStudio(studioId);
        appCache.invalidate(`projects:${studioId}`);
        appCache.invalidate(`dashboard:${studioId}`);
        appCache.invalidate(`clients:${studioId}`);

        return res.json(formatted);
    } catch (err) {
        console.error('Error updating project:', err);
        if (err instanceof z.ZodError) {
            return res.status(400).json({ error: err.errors[0]?.message || 'Validation failed' });
        }
        return res.status(500).json({ error: err.message || 'Failed to update project' });
    }
}

export async function deleteProject(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const project = await prisma.project.findFirst({
        where: { id, studioId },
        include: {
            projectEvents: { select: { id: true } },
            invoices: { select: { id: true } },
        },
    });
    if (!project) {
        return res.status(404).json({ error: 'Project not found' });
    }

    const eventIds = project.projectEvents.map((e) => e.id);
    const invoiceIds = project.invoices.map((i) => i.id);

    // Cascading hard delete: remove events, team, allocations, invoices, payments, and project from DB
    await prisma.$transaction(async (tx) => {
        // 1. Unlink any resource sharing requests
        await tx.resourceSharingRequest.updateMany({
            where: { projectId: id },
            data: { projectId: null, projectEventId: null },
        });

        // 2. Cascade delete project events relations
        if (eventIds.length > 0) {
            await tx.assetAllocation.deleteMany({
                where: { projectEventId: { in: eventIds } },
            });
            await tx.projectTeam.deleteMany({
                where: { projectEventId: { in: eventIds } },
            });
            await tx.projectLink.deleteMany({
                where: { projectEventId: { in: eventIds } },
            });
            await tx.projectEvent.deleteMany({
                where: { id: { in: eventIds } },
            });
        }

        // 3. Cascade delete invoices and payments
        if (invoiceIds.length > 0) {
            await tx.reminderLog.deleteMany({
                where: { invoiceId: { in: invoiceIds } },
            });
            await tx.invoiceItem.deleteMany({
                where: { invoiceId: { in: invoiceIds } },
            });
        }
        await tx.clientPayment.deleteMany({
            where: { projectId: id },
        });
        if (invoiceIds.length > 0) {
            await tx.invoice.deleteMany({
                where: { id: { in: invoiceIds } },
            });
        }

        // 4. Hard delete project record directly from MySQL
        await tx.project.delete({
            where: { id },
        });
    });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'PROJECT_DELETED',
        entityType: 'Project',
        entityId: id,
        before: { name: project.name, projectCode: project.projectCode },
    });

    appCache.invalidateStudio(studioId);
    appCache.invalidate(`projects:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    appCache.invalidate(`clients:${studioId}`);
    return res.json({ message: 'Project deleted permanently from database' });
}
