import { z } from 'zod';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { isValidEmail, isValidPhone } from '../utils/validation.js';
import { appCache } from '../utils/cache.js';

const createClientSchema = z.object({
    name: z.string().trim().min(2, 'Client name must be at least 2 characters'),
    clientCode: z.string().optional(),
    phone: z.string().optional().nullable().refine(
        (val) => !val || !val.trim() || isValidPhone(val),
        { message: 'Invalid phone number format. Must be a valid 10-digit Indian phone or 7-15 digits international number.' }
    ),
    email: z.string().trim().optional().nullable().refine(
        (val) => !val || !val.trim() || isValidEmail(val),
        { message: 'Invalid email address format (e.g. client@example.com).' }
    ),
    address: z.string().optional().nullable(),
    gstNumber: z.string().optional().nullable(),
    preferredContact: z.enum(['phone', 'email', 'whatsapp']).default('phone'),
    clientType: z.enum(['direct', 'shared_resource', 'partner_client']).default('direct'),
    partnerStudioId: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
});
const updateClientSchema = createClientSchema.partial().extend({
    status: z.enum(['active', 'archived']).optional(),
});
export async function getClients(req, res) {
    const studioId = req.studioId;
    const { search, status = 'active', clientType, page = '1', limit = '50' } = req.query;

    const cacheKey = `clients:${studioId}:${search || ''}:${status || 'active'}:${clientType || 'all'}:${page}:${limit}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }
    const whereClause = {
        studioId,
        ...(status !== 'all' ? { status: status } : {}),
        ...(clientType && clientType !== 'all' ? { clientType } : {}),
    };
    if (search) {
        const q = String(search).trim();
        whereClause.OR = [
            { name: { contains: q } },
            { clientCode: { contains: q } },
            { phone: { contains: q } },
            { email: { contains: q } },
        ];
    }
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const take = parseInt(limit, 10);
    const [clients, total] = await Promise.all([
        prisma.client.findMany({
            where: whereClause,
            include: {
                sharedResourceRequests: {
                    select: {
                        id: true,
                        title: true,
                        status: true,
                        totalAmount: true,
                        pendingAmount: true,
                        startDate: true,
                        endDate: true,
                        partner: {
                            select: { name: true, contactPerson: true },
                        },
                        items: {
                            select: { itemName: true, resourceType: true, quantity: true },
                        },
                    },
                },
                projects: {
                    select: {
                        id: true,
                        projectCode: true,
                        name: true,
                        status: true,
                        quotedAmount: true,
                        bookingDate: true,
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
                },
            },
            orderBy: { createdAt: 'desc' },
            skip,
            take,
        }),
        prisma.client.count({ where: whereClause }),
    ]);
    // Transform and compute total billed & outstanding
    const formattedClients = clients.map((c) => {
        let totalBilled = 0;
        let totalPaid = 0;
        for (const proj of c.projects) {
            for (const inv of proj.invoices) {
                totalBilled += Number(inv.totalAmount);
                for (const pay of inv.clientPayments) {
                    totalPaid += Number(pay.amount);
                }
            }
        }
        return {
            ...c,
            metrics: {
                totalProjects: c.projects.length,
                totalBilled,
                totalPaid,
                outstandingBalance: Math.max(0, totalBilled - totalPaid),
            },
        };
    });
    const responseData = {
        data: formattedClients,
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
export async function getClientById(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const client = await prisma.client.findFirst({
        where: { id, studioId },
        include: {
            sharedResourceRequests: {
                include: {
                    partner: true,
                    items: true,
                    allocations: true,
                    payments: true,
                },
                orderBy: { startDate: 'desc' },
            },
            projects: {
                include: {
                    projectEvents: {
                        include: {
                            projectLinks: true,
                            projectTeam: {
                                include: {
                                    staffProfile: true,
                                },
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
                },
                orderBy: { createdAt: 'desc' },
            },
        },
    });
    if (!client) {
        return res.status(404).json({ error: 'Client not found in this studio' });
    }
    // Calculate client financial summary
    let totalBilled = 0;
    let totalPaid = 0;
    for (const proj of client.projects) {
        for (const inv of proj.invoices) {
            totalBilled += Number(inv.totalAmount);
            for (const pay of inv.clientPayments) {
                if (pay.status === 'confirmed') {
                    totalPaid += Number(pay.amount);
                }
            }
        }
    }
    return res.json({
        ...client,
        financialSummary: {
            totalBilled,
            totalPaid,
            outstandingBalance: Math.max(0, totalBilled - totalPaid),
        },
    });
}
export async function createClient(req, res) {
    const studioId = req.studioId;
    const data = createClientSchema.parse(req.body);
    // Generate client code if not supplied, e.g. CL-004
    let clientCode = data.clientCode?.trim();
    if (!clientCode) {
        const count = await prisma.client.count({ where: { studioId } });
        clientCode = `CL-${String(count + 1).padStart(3, '0')}`;
    }
    // Check unique code
    const existing = await prisma.client.findFirst({
        where: { studioId, clientCode },
    });
    if (existing) {
        return res.status(400).json({ error: `Client code "${clientCode}" already exists in your studio.` });
    }
    if (!data.phone?.trim() && !data.email?.trim()) {
        return res.status(400).json({ error: 'Please provide at least a phone number or email address for the client.' });
    }
    const client = await prisma.client.create({
        data: {
            studioId,
            clientCode,
            name: data.name,
            phone: data.phone || null,
            email: data.email || null,
            address: data.address || null,
            gstNumber: data.gstNumber ? String(data.gstNumber).trim() : null,
            preferredContact: data.preferredContact,
            clientType: data.clientType || 'direct',
            partnerStudioId: data.partnerStudioId || null,
            notes: data.notes || null,
            createdBy: req.user?.name,
            status: 'active',
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'CLIENT_CREATED',
        entityType: 'Client',
        entityId: client.id,
        after: { name: client.name, clientCode: client.clientCode },
    });
    appCache.invalidateStudio(studioId);
    appCache.invalidate(`clients:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    return res.status(201).json(client);
}
export async function updateClient(req, res) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;
        const data = updateClientSchema.parse(req.body);
        const existing = await prisma.client.findFirst({
            where: { id, studioId },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Client not found in this studio' });
        }
        const updated = await prisma.client.update({
            where: { id },
            data: {
                name: data.name ?? existing.name,
                phone: data.phone ?? existing.phone,
                email: data.email ?? existing.email,
                address: data.address !== undefined ? data.address : existing.address,
                gstNumber: data.gstNumber !== undefined ? (data.gstNumber ? String(data.gstNumber).trim() : null) : existing.gstNumber,
                preferredContact: data.preferredContact ?? existing.preferredContact,
                clientType: data.clientType ?? existing.clientType,
                partnerStudioId: data.partnerStudioId !== undefined ? data.partnerStudioId : existing.partnerStudioId,
                notes: data.notes !== undefined ? data.notes : existing.notes,
                status: data.status ?? existing.status,
            },
        });
        // Non-blocking background audit logging to prevent network roundtrip delay
        logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'CLIENT_UPDATED',
            entityType: 'Client',
            entityId: updated.id,
            before: existing,
            after: updated,
        }).catch((err) => console.error('Failed to log client update audit:', err));

        appCache.invalidateStudio(studioId);
        appCache.invalidate(`clients:${studioId}`);
        appCache.invalidate(`dashboard:${studioId}`);
        return res.json(updated);
    } catch (err) {
        console.error('Error updating client:', err);
        if (err instanceof z.ZodError) {
            return res.status(400).json({ error: err.errors[0]?.message || 'Validation failed' });
        }
        return res.status(500).json({ error: err.message || 'Failed to update client' });
    }
}
export async function archiveClient(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const client = await prisma.client.findFirst({
        where: { id, studioId },
        include: {
            projects: {
                select: { id: true },
            },
        },
    });
    if (!client) {
        return res.status(404).json({ error: 'Client not found in this studio' });
    }

    const projectIds = client.projects.map((p) => p.id);

    // Cascading hard delete: remove project events, financial records, sharing relations, and client from DB
    await prisma.$transaction(async (tx) => {
        // 1. Unlink resource sharing requests pointing to this client
        await tx.resourceSharingRequest.updateMany({
            where: { clientId: id },
            data: { clientId: null },
        });

        // 2. Cascade delete all linked projects and their sub-entities
        if (projectIds.length > 0) {
            await tx.resourceSharingRequest.updateMany({
                where: { projectId: { in: projectIds } },
                data: { projectId: null, projectEventId: null },
            });

            const events = await tx.projectEvent.findMany({
                where: { projectId: { in: projectIds } },
                select: { id: true },
            });
            const eventIds = events.map((e) => e.id);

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

            const invoices = await tx.invoice.findMany({
                where: { projectId: { in: projectIds } },
                select: { id: true },
            });
            const invoiceIds = invoices.map((i) => i.id);

            if (invoiceIds.length > 0) {
                await tx.reminderLog.deleteMany({
                    where: { invoiceId: { in: invoiceIds } },
                });
                await tx.invoiceItem.deleteMany({
                    where: { invoiceId: { in: invoiceIds } },
                });
            }

            await tx.clientPayment.deleteMany({
                where: { projectId: { in: projectIds } },
            });

            if (invoiceIds.length > 0) {
                await tx.invoice.deleteMany({
                    where: { id: { in: invoiceIds } },
                });
            }

            await tx.project.deleteMany({
                where: { id: { in: projectIds } },
            });
        }

        // 3. Permanently hard delete the client record from MySQL
        await tx.client.delete({
            where: { id },
        });
    });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'CLIENT_DELETED',
        entityType: 'Client',
        entityId: id,
        before: { name: client.name, clientCode: client.clientCode },
    });

    appCache.invalidateStudio(studioId);
    appCache.invalidate(`clients:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    appCache.invalidate(`projects:${studioId}`);
    return res.json({ message: 'Client and associated records deleted permanently from database' });
}

export const deleteClient = archiveClient;
