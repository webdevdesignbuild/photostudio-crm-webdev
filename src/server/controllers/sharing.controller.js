import { z } from 'zod';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { Prisma } from '@prisma/client';
import { appCache } from '../utils/cache.js';

// ==============================================================================
// VALIDATION SCHEMAS
// ==============================================================================

const createPartnerSchema = z.object({
    name: z.string().min(1, 'Studio name is required'),
    contactPerson: z.string().min(1, 'Contact person is required'),
    phone: z.string().optional().nullable(),
    email: z.string().email('Invalid email address').optional().nullable().or(z.literal('')),
    address: z.string().optional().nullable(),
    city: z.string().optional().default('Bengaluru'),
    status: z.enum(['active', 'inactive']).default('active'),
    partnerStudioId: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
});

const updatePartnerSchema = createPartnerSchema.partial();

const sharingItemSchema = z.object({
    resourceType: z.enum(['photographer', 'videographer', 'camera', 'lens', 'lighting', 'drone', 'other']),
    itemName: z.string().min(1, 'Item name is required'),
    quantity: z.number().int().min(1).default(1),
    estimatedDuration: z.string().optional().nullable(),
    specifications: z.string().optional().nullable(),
    agreedRate: z.number().min(0).default(0),
    rateUnit: z.enum(['per_shoot', 'per_day', 'per_hour']).default('per_shoot'),
});

const createRequestSchema = z.object({
    partnerId: z.string().min(1, 'Partner studio is required'),
    projectId: z.string().optional().nullable(),
    projectEventId: z.string().optional().nullable(),
    clientId: z.string().optional().nullable(),
    clientName: z.string().optional().nullable(),
    clientPhone: z.string().optional().nullable(),
    clientEmail: z.string().optional().nullable(),
    clientAddress: z.string().optional().nullable(),
    createNewClient: z.boolean().optional().default(false),
    createNewProject: z.boolean().optional().default(false),
    projectName: z.string().optional().nullable(),
    projectType: z.string().optional().default('wedding'),
    title: z.string().min(1, 'Title / Shoot name is required'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    callTime: z.string().optional().nullable(),
    shootLocation: z.string().optional().nullable(),
    specialInstructions: z.string().optional().nullable(),
    status: z.enum(['pending', 'accepted', 'in_progress', 'completed', 'cancelled']).optional().default('accepted'),
    chargeType: z.enum(['fixed', 'daily', 'hourly']).default('fixed'),
    totalAmount: z.number().min(0).default(0),
    items: z.array(sharingItemSchema).min(1, 'At least one resource item is required'),
});

const updateStatusSchema = z.object({
    status: z.enum(['pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled']),
    decisionNotes: z.string().optional().nullable(),
    chargeType: z.enum(['fixed', 'daily', 'hourly']).optional(),
    totalAmount: z.number().min(0).optional(),
    cancellationReason: z.string().optional().nullable(),
});

const allocateResourceSchema = z.object({
    sharingItemId: z.string().optional().nullable(),
    resourceType: z.enum(['staff', 'equipment']),
    staffProfileId: z.string().optional().nullable(),
    assetId: z.string().optional().nullable(),
    assignedName: z.string().min(1, 'Assigned resource name is required'),
    handoverCondition: z.enum(['new', 'excellent', 'good', 'fair', 'damaged']).optional(),
    conditionNotes: z.string().optional().nullable(),
});

const updateAllocationSchema = z.object({
    status: z.enum(['allocated', 'handed_over', 'returned', 'damaged', 'cancelled']),
    handoverCondition: z.enum(['new', 'excellent', 'good', 'fair', 'damaged']).optional(),
    returnCondition: z.enum(['new', 'excellent', 'good', 'fair', 'damaged']).optional(),
    conditionNotes: z.string().optional().nullable(),
    handoverAt: z.string().optional(),
    returnAt: z.string().optional(),
});

const recordPaymentSchema = z.object({
    amount: z.number().positive('Payment amount must be greater than 0'),
    currency: z.string().default('INR'),
    paymentDate: z.string().optional(),
    paymentType: z.enum(['advance', 'milestone', 'final_settlement']).default('advance'),
    paymentMethod: z.enum(['upi', 'bank_transfer', 'cash', 'cheque', 'other']).default('bank_transfer'),
    transactionReference: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
});

// Helper to sanitize nullable string foreign keys
function cleanFk(val) {
    if (!val || typeof val !== 'string' || val.trim() === '') return null;
    return val.trim();
}

// ==============================================================================
// 1. PARTNER STUDIOS MANAGEMENT
// ==============================================================================

export async function getPartners(req, res, next) {
    try {
        const studioId = req.studioId;
        const { status, search } = req.query;

        const cacheKey = `sharing:partners:${studioId}:${status || 'all'}:${search || ''}`;
        const cached = appCache.get(cacheKey);
        if (cached) {
            return res.json(cached);
        }

        const where = { studioId };
        if (status && status !== 'all') {
            where.status = status;
        }
        if (search) {
            const q = String(search).trim();
            where.OR = [
                { name: { contains: q } },
                { contactPerson: { contains: q } },
                { email: { contains: q } },
                { phone: { contains: q } },
                { city: { contains: q } },
            ];
        }

        const partners = await prisma.partnerStudio.findMany({
            where,
            include: {
                partnerStudio: {
                    select: { id: true, name: true, slug: true, email: true, phone: true, city: true },
                },
                requests: {
                    select: { id: true, status: true, totalAmount: true, pendingAmount: true },
                },
            },
            orderBy: { name: 'asc' },
        });

        const enriched = partners.map(p => {
            const totalRequests = p.requests.length;
            const activeRequests = p.requests.filter(r => ['pending', 'accepted', 'in_progress'].includes(r.status)).length;
            const totalSpend = p.requests
                .filter(r => ['accepted', 'in_progress', 'completed'].includes(r.status))
                .reduce((sum, r) => sum + Number(r.totalAmount || 0), 0);

            return {
                ...p,
                totalRequests,
                activeRequests,
                totalSpend,
            };
        });

        appCache.set(cacheKey, enriched, 600);
        return res.json(enriched);
    } catch (err) {
        next(err);
    }
}

export async function getPartnerById(req, res, next) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;

        const partner = await prisma.partnerStudio.findFirst({
            where: { id, studioId },
            include: {
                partnerStudio: {
                    select: { id: true, name: true, slug: true, email: true, phone: true, city: true },
                },
                requests: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                },
            },
        });

        if (!partner) {
            return res.status(404).json({ error: 'Partner studio not found' });
        }

        return res.json(partner);
    } catch (err) {
        next(err);
    }
}

export async function createPartner(req, res, next) {
    try {
        const studioId = req.studioId;
        const data = createPartnerSchema.parse(req.body);

        // Sanitize partnerStudioId so empty string "" is never passed to Prisma
        let matchedStudioId = cleanFk(data.partnerStudioId);

        // Auto-detect if another registered Studio matches the email if not explicitly provided
        if (!matchedStudioId && data.email && data.email.trim()) {
            const matched = await prisma.studio.findFirst({
                where: {
                    email: data.email.trim(),
                    id: { not: studioId },
                },
                select: { id: true },
            });
            if (matched) {
                matchedStudioId = matched.id;
            }
        }

        const partner = await prisma.partnerStudio.create({
            data: {
                studioId,
                partnerStudioId: matchedStudioId,
                name: data.name.trim(),
                contactPerson: data.contactPerson.trim(),
                phone: data.phone?.trim() || null,
                email: data.email?.trim() || null,
                address: data.address?.trim() || null,
                city: data.city?.trim() || 'Bengaluru',
                status: data.status || 'active',
                notes: data.notes?.trim() || null,
            },
            include: {
                partnerStudio: {
                    select: { id: true, name: true, slug: true, email: true },
                },
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'PARTNER_STUDIO_CREATED',
            entityType: 'PartnerStudio',
            entityId: partner.id,
            after: { name: partner.name, contact: partner.contactPerson },
        });

        appCache.invalidate(`sharing:${studioId}`);
        return res.status(201).json(partner);
    } catch (err) {
        next(err);
    }
}

export async function updatePartner(req, res, next) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;
        const data = updatePartnerSchema.parse(req.body);

        const existing = await prisma.partnerStudio.findFirst({
            where: { id, studioId },
        });

        if (!existing) {
            return res.status(404).json({ error: 'Partner studio not found' });
        }

        let partnerStudioId = data.partnerStudioId !== undefined ? cleanFk(data.partnerStudioId) : existing.partnerStudioId;
        if (data.email && !partnerStudioId) {
            const matched = await prisma.studio.findFirst({
                where: { email: data.email.trim(), id: { not: studioId } },
                select: { id: true },
            });
            if (matched) partnerStudioId = matched.id;
        }

        const updated = await prisma.partnerStudio.update({
            where: { id },
            data: {
                name: data.name?.trim() ?? existing.name,
                contactPerson: data.contactPerson?.trim() ?? existing.contactPerson,
                phone: data.phone !== undefined ? data.phone?.trim() || null : existing.phone,
                email: data.email !== undefined ? data.email?.trim() || null : existing.email,
                address: data.address !== undefined ? data.address?.trim() || null : existing.address,
                city: data.city?.trim() ?? existing.city,
                status: data.status ?? existing.status,
                notes: data.notes !== undefined ? data.notes?.trim() || null : existing.notes,
                partnerStudioId,
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'PARTNER_STUDIO_UPDATED',
            entityType: 'PartnerStudio',
            entityId: updated.id,
            before: existing,
            after: updated,
        });

        appCache.invalidate(`sharing:${studioId}`);
        return res.json(updated);
    } catch (err) {
        next(err);
    }
}

export async function deletePartner(req, res, next) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;

        const existing = await prisma.partnerStudio.findFirst({
            where: { id, studioId },
            include: { requests: { select: { id: true } } },
        });

        if (!existing) {
            return res.status(404).json({ error: 'Partner studio not found' });
        }

        const requestIds = existing.requests.map((r) => r.id);

        // Cascading hard delete: remove allocations, items, payments, requests, and partner studio record from MySQL
        await prisma.$transaction(async (tx) => {
            if (requestIds.length > 0) {
                await tx.sharedResourceAllocation.deleteMany({
                    where: { requestId: { in: requestIds } },
                });
                await tx.resourceSharingItem.deleteMany({
                    where: { requestId: { in: requestIds } },
                });
                await tx.sharedResourcePayment.deleteMany({
                    where: { requestId: { in: requestIds } },
                });
                await tx.resourceSharingRequest.deleteMany({
                    where: { id: { in: requestIds } },
                });
            }

            // Unlink any clients pointing to this partnerStudioId
            await tx.client.updateMany({
                where: { studioId, partnerStudioId: id },
                data: { partnerStudioId: null },
            });

            // Hard delete the partner studio record
            await tx.partnerStudio.delete({ where: { id } });
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'PARTNER_STUDIO_DELETED',
            entityType: 'PartnerStudio',
            entityId: id,
            before: { name: existing.name },
        });

        appCache.invalidateStudio(studioId);
        appCache.invalidate(`sharing:${studioId}`);
        return res.json({ message: 'Partner studio and associated sharing records deleted permanently from database' });
    } catch (err) {
        next(err);
    }
}

// Search registered platform studios for quick discovery & partnering
export async function getPlatformDirectory(req, res, next) {
    try {
        const currentStudioId = req.studioId;
        const { search } = req.query;

        // Note: Studio has `status` (active, suspended, trial), NOT `isSuspended`!
        const where = {
            id: { not: currentStudioId },
            status: { not: 'suspended' },
        };

        if (search) {
            const q = String(search).trim();
            where.OR = [
                { name: { contains: q } },
                { city: { contains: q } },
                { email: { contains: q } },
            ];
        }

        const studios = await prisma.studio.findMany({
            where,
            select: {
                id: true,
                name: true,
                slug: true,
                email: true,
                phone: true,
                city: true,
            },
            take: 20,
            orderBy: { name: 'asc' },
        });

        return res.json(studios);
    } catch (err) {
        next(err);
    }
}

// ==============================================================================
// 2. RESOURCE SHARING REQUESTS
// ==============================================================================

export async function getSharingRequests(req, res, next) {
    try {
        const studioId = req.studioId;
        const { direction = 'all', status, partnerId, startDate, endDate, search } = req.query;

        const cacheKey = `sharing:requests:${studioId}:${direction}:${status || 'all'}:${partnerId || 'all'}:${startDate || ''}:${endDate || ''}:${search || ''}`;
        const cached = appCache.get(cacheKey);
        if (cached) {
            return res.json(cached);
        }

        // Strict multi-tenant isolation:
        // Outgoing: requestingStudioId = studioId
        // Incoming: partnerStudioId = studioId OR partner.partnerStudioId = studioId
        let where = {};

        if (direction === 'outgoing') {
            where.requestingStudioId = studioId;
        } else if (direction === 'incoming') {
            where.OR = [
                { partnerStudioId: studioId },
                { partner: { partnerStudioId: studioId } },
            ];
        } else {
            where.OR = [
                { requestingStudioId: studioId },
                { partnerStudioId: studioId },
                { partner: { partnerStudioId: studioId } },
            ];
        }

        if (status && status !== 'all') {
            where.status = status;
        }
        if (partnerId) {
            where.partnerId = partnerId;
        }
        if (startDate) {
            where.startDate = { gte: new Date(startDate) };
        }
        if (endDate) {
            where.endDate = { lte: new Date(endDate) };
        }
        if (search) {
            const q = String(search).trim();
            where.AND = [
                {
                    OR: [
                        { title: { contains: q } },
                        { shootLocation: { contains: q } },
                        { partner: { name: { contains: q } } },
                    ],
                },
            ];
        }

        const requests = await prisma.resourceSharingRequest.findMany({
            where,
            include: {
                requestingStudio: {
                    select: { id: true, name: true, slug: true, email: true, phone: true, city: true },
                },
                partnerStudio: {
                    select: { id: true, name: true, slug: true, email: true, phone: true, city: true },
                },
                partner: true,
                project: {
                    select: { id: true, name: true, projectCode: true },
                },
                client: {
                    select: { id: true, clientCode: true, name: true, phone: true, email: true, clientType: true },
                },
                items: true,
                allocations: {
                    include: {
                        staffProfile: { select: { id: true, name: true, phone: true, skills: true } },
                        asset: { select: { id: true, assetCode: true, make: true, model: true, category: true, condition: true } },
                    },
                },
                payments: {
                    orderBy: { paymentDate: 'desc' },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        // Sanitize output based on tenant role:
        // Partner studio NEVER sees requesting studio's client details or internal financial records.
        const sanitized = requests.map(reqItem => {
            const isRequesting = reqItem.requestingStudioId === studioId;
            return {
                ...reqItem,
                isRequestingStudio: isRequesting,
                isPartnerStudio: !isRequesting,
                client: isRequesting && reqItem.client ? { ...reqItem.client, clientType: 'shared_resource' } : null,
                clientName: isRequesting ? reqItem.clientName : null,
                clientPhone: isRequesting ? reqItem.clientPhone : null,
                clientEmail: isRequesting ? reqItem.clientEmail : null,
                project: reqItem.project ? {
                    id: reqItem.project.id,
                    name: reqItem.project.name,
                    projectCode: reqItem.project.projectCode,
                } : null,
            };
        });

        appCache.set(cacheKey, sanitized, 600);
        return res.json(sanitized);
    } catch (err) {
        next(err);
    }
}

export async function getSharingRequestById(req, res, next) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;

        const request = await prisma.resourceSharingRequest.findFirst({
            where: {
                id,
                OR: [
                    { requestingStudioId: studioId },
                    { partnerStudioId: studioId },
                    { partner: { partnerStudioId: studioId } },
                ],
            },
            include: {
                requestingStudio: {
                    select: { id: true, name: true, slug: true, email: true, phone: true, city: true },
                },
                partnerStudio: {
                    select: { id: true, name: true, slug: true, email: true, phone: true, city: true },
                },
                partner: true,
                project: {
                    select: { id: true, name: true, projectCode: true },
                },
                client: {
                    select: { id: true, clientCode: true, name: true, phone: true, email: true, clientType: true },
                },
                items: {
                    include: {
                        allocations: {
                            include: {
                                staffProfile: { select: { id: true, name: true, phone: true, skills: true } },
                                asset: { select: { id: true, assetCode: true, make: true, model: true, category: true, condition: true } },
                            },
                        },
                    },
                },
                allocations: {
                    include: {
                        staffProfile: { select: { id: true, name: true, phone: true, skills: true } },
                        asset: { select: { id: true, assetCode: true, make: true, model: true, category: true, condition: true } },
                    },
                },
                payments: {
                    orderBy: { paymentDate: 'desc' },
                },
            },
        });

        if (!request) {
            return res.status(404).json({ error: 'Resource sharing request not found' });
        }

        const isRequesting = request.requestingStudioId === studioId;
        return res.json({
            ...request,
            isRequestingStudio: isRequesting,
            isPartnerStudio: !isRequesting,
        });
    } catch (err) {
        next(err);
    }
}

export async function createSharingRequest(req, res, next) {
    try {
        const studioId = req.studioId;
        const data = createRequestSchema.parse(req.body);

        // Verify partner exists and belongs to current studio
        const partner = await prisma.partnerStudio.findFirst({
            where: { id: data.partnerId, studioId },
        });

        if (!partner) {
            return res.status(400).json({ error: 'Invalid partner studio specified' });
        }

        const cleanProjectId = cleanFk(data.projectId);
        const cleanProjectEventId = cleanFk(data.projectEventId);
        let linkedClientId = cleanFk(data.clientId);
        let clientName = data.clientName?.trim() || null;
        let clientPhone = data.clientPhone?.trim() || null;
        let clientEmail = data.clientEmail?.trim() || null;
        const clientAddress = data.clientAddress?.trim() || null;

        // If explicit new client requested, disregard any previously passed clientId
        if (data.createNewClient) {
            linkedClientId = null;
        }

        // Verify project belongs to current studio if provided and inherit client if not creating fresh client
        if (cleanProjectId) {
            const proj = await prisma.project.findFirst({
                where: { id: cleanProjectId, studioId },
                include: { client: true },
            });
            if (!proj) {
                return res.status(400).json({ error: 'Linked project not found in your studio' });
            }
            if (proj.client && !data.createNewClient) {
                if (!linkedClientId) linkedClientId = proj.client.id;
                clientName = clientName || proj.client.name;
                clientPhone = clientPhone || proj.client.phone;
                clientEmail = clientEmail || proj.client.email;
            }
        }

        // If client details are provided without a linked client, find or create client record in CRM
        if (data.createNewClient || (!linkedClientId && clientName)) {
            let existingClient = null;
            if (clientPhone || clientEmail) {
                existingClient = await prisma.client.findFirst({
                    where: {
                        studioId,
                        OR: [
                            ...(clientPhone ? [{ phone: clientPhone }] : []),
                            ...(clientEmail ? [{ email: clientEmail }] : []),
                        ],
                    },
                });
            }

            if (existingClient && !data.createNewClient) {
                linkedClientId = existingClient.id;
            } else if (existingClient && data.createNewClient) {
                // Client exists by exact phone/email: reactivate and update to shared_resource
                await prisma.client.update({
                    where: { id: existingClient.id },
                    data: {
                        status: 'active',
                        clientType: 'shared_resource',
                        partnerStudioId: partner.id,
                        name: clientName || existingClient.name,
                        address: clientAddress || existingClient.address,
                    },
                });
                linkedClientId = existingClient.id;
            } else if (clientName) {
                const count = await prisma.client.count({ where: { studioId } });
                const clientCode = `CL-${String(count + 1).padStart(4, '0')}`;
                const newClient = await prisma.client.create({
                    data: {
                        studioId,
                        clientCode,
                        name: clientName,
                        phone: clientPhone,
                        email: clientEmail,
                        address: clientAddress,
                        clientType: 'shared_resource',
                        partnerStudioId: partner.id,
                        notes: `Client record created for shared resource shoot: "${data.title}" with Partner: ${partner.name}`,
                        status: 'active',
                    },
                });
                linkedClientId = newClient.id;
            }
        }

        // Ensure that any linked client is active and updated to clientType = 'shared_resource'
        if (linkedClientId) {
            await prisma.client.update({
                where: { id: linkedClientId },
                data: {
                    status: 'active',
                    clientType: 'shared_resource',
                    partnerStudioId: partner.id,
                },
            }).catch((err) => console.warn('Could not update client to shared_resource:', err));

            appCache.invalidate(`clients:${studioId}`);
        }

        const startDate = new Date(data.startDate);
        const endDate = new Date(data.endDate);

        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
            return res.status(400).json({ error: 'Invalid start or end date' });
        }
        if (endDate < startDate) {
            return res.status(400).json({ error: 'End date cannot be earlier than start date' });
        }

        // Calculate initial total amount from items if not explicitly provided
        let computedTotal = Number(data.totalAmount || 0);
        if (computedTotal === 0 && data.items?.length > 0) {
            computedTotal = data.items.reduce((sum, item) => sum + (Number(item.agreedRate || 0) * (item.quantity || 1)), 0);
        }

        // Create new project directly from this form if requested
        let finalProjectId = cleanProjectId;
        if (data.createNewProject || (!finalProjectId && data.projectName?.trim())) {
            // Prisma Project model requires a clientId foreign key
            if (!linkedClientId) {
                const fallbackClientName = clientName || `${partner.name} Client`;
                const count = await prisma.client.count({ where: { studioId } });
                const clientCode = `CL-${String(count + 1).padStart(4, '0')}`;
                const newClient = await prisma.client.create({
                    data: {
                        studioId,
                        clientCode,
                        name: fallbackClientName,
                        phone: clientPhone,
                        email: clientEmail,
                        address: clientAddress,
                        clientType: 'shared_resource',
                        partnerStudioId: partner.id,
                        notes: `Auto-created client for shared project with Partner: ${partner.name}`,
                        status: 'active',
                    },
                });
                linkedClientId = newClient.id;
                clientName = newClient.name;
                appCache.invalidate(`clients:${studioId}`);
            }

            const projectCount = await prisma.project.count({ where: { studioId } });
            const projectCode = `PRJ-${new Date().getFullYear()}-${String(projectCount + 1).padStart(3, '0')}`;
            const projName = (data.projectName?.trim()) || data.title?.trim() || `Shared Shoot - ${clientName || partner.name}`;

            const newProj = await prisma.project.create({
                data: {
                    studioId,
                    clientId: linkedClientId,
                    projectCode,
                    name: projName,
                    projectType: data.projectType || 'wedding',
                    quotedAmount: computedTotal,
                    status: 'confirmed',
                    bookingDate: startDate,
                    isShared: true,
                    notes: `Created directly from Shared Resource Form. Partner Studio: ${partner.name}. Shoot: ${data.title}`,
                    createdBy: req.user?.name,
                },
            });
            finalProjectId = newProj.id;
            appCache.invalidate(`projects:${studioId}`);
        } else if (finalProjectId) {
            // Existing project linked: ensure isShared is tagged true
            await prisma.project.update({
                where: { id: finalProjectId },
                data: { isShared: true },
            }).catch(() => {});
            appCache.invalidate(`projects:${studioId}`);
        }

        const created = await prisma.resourceSharingRequest.create({
            data: {
                requestingStudioId: studioId,
                partnerStudioId: partner.partnerStudioId || null,
                partnerId: partner.id,
                projectId: finalProjectId,
                projectEventId: cleanProjectEventId,
                clientId: linkedClientId,
                clientName: clientName,
                clientPhone: clientPhone,
                clientEmail: clientEmail,
                title: data.title.trim(),
                startDate,
                endDate,
                callTime: data.callTime?.trim() || null,
                shootLocation: data.shootLocation?.trim() || null,
                specialInstructions: data.specialInstructions?.trim() || null,
                status: data.status || 'accepted',
                decisionDate: (data.status === 'accepted' || !data.status) ? new Date() : null,
                chargeType: data.chargeType || 'fixed',
                totalAmount: new Prisma.Decimal(computedTotal),
                advanceAmount: new Prisma.Decimal(0),
                pendingAmount: new Prisma.Decimal(computedTotal),
                paymentStatus: 'unpaid',
                items: {
                    create: data.items.map(item => ({
                        resourceType: item.resourceType,
                        itemName: item.itemName.trim(),
                        quantity: item.quantity || 1,
                        estimatedDuration: item.estimatedDuration?.trim() || null,
                        specifications: item.specifications?.trim() || null,
                        agreedRate: new Prisma.Decimal(item.agreedRate || 0),
                        rateUnit: item.rateUnit || 'per_shoot',
                    })),
                },
            },
            include: {
                items: true,
                partner: true,
                project: { select: { id: true, name: true, projectCode: true } },
                client: { select: { id: true, clientCode: true, name: true, phone: true, email: true, clientType: true } },
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'RESOURCE_SHARING_REQUEST_CREATED',
            entityType: 'ResourceSharingRequest',
            entityId: created.id,
            after: { title: created.title, partner: partner.name, totalAmount: computedTotal },
        });

        appCache.invalidate(`sharing:${studioId}`);
        appCache.invalidate(`clients:${studioId}`);
        appCache.invalidate(`projects:${studioId}`);
        appCache.invalidate(`dashboard:${studioId}`);

        return res.status(201).json(created);
    } catch (err) {
        next(err);
    }
}

export async function updateRequestStatus(req, res, next) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;
        const data = updateStatusSchema.parse(req.body);

        const request = await prisma.resourceSharingRequest.findFirst({
            where: {
                id,
                OR: [
                    { requestingStudioId: studioId },
                    { partnerStudioId: studioId },
                    { partner: { partnerStudioId: studioId } },
                ],
            },
            include: { partner: true },
        });

        if (!request) {
            return res.status(404).json({ error: 'Sharing request not found' });
        }

        const isRequesting = request.requestingStudioId === studioId;
        const isPartner = request.partnerStudioId === studioId || request.partner.partnerStudioId === studioId;

        // Authorization checks for transitions
        if (!isRequesting && !isPartner) {
            return res.status(403).json({ error: 'Unauthorized to update this sharing record' });
        }

        const updatePayload = {
            status: data.status,
        };

        if (['accepted', 'rejected'].includes(data.status)) {
            updatePayload.decisionDate = new Date();
            updatePayload.decisionByUserId = req.user?.id || null;
            if (data.decisionNotes !== undefined) {
                updatePayload.decisionNotes = data.decisionNotes;
            }
        }

        if (data.status === 'cancelled' && data.cancellationReason) {
            updatePayload.cancellationReason = data.cancellationReason;
        }

        if (data.chargeType) {
            updatePayload.chargeType = data.chargeType;
        }

        if (data.totalAmount !== undefined) {
            const newTotal = new Prisma.Decimal(data.totalAmount);
            updatePayload.totalAmount = newTotal;
            const advance = Number(request.advanceAmount || 0);
            updatePayload.pendingAmount = new Prisma.Decimal(Math.max(0, Number(newTotal) - advance));
        }

        const updated = await prisma.resourceSharingRequest.update({
            where: { id },
            data: updatePayload,
            include: {
                items: true,
                allocations: true,
                partner: true,
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: `RESOURCE_SHARING_REQUEST_${data.status.toUpperCase()}`,
            entityType: 'ResourceSharingRequest',
            entityId: id,
            before: { status: request.status },
            after: { status: updated.status },
        });

        appCache.invalidate(`sharing:${studioId}`);
        appCache.invalidate(`dashboard:${studioId}`);
        return res.json(updated);
    } catch (err) {
        next(err);
    }
}

export async function updateSharingRequest(req, res, next) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;
        const { title, startDate, endDate, callTime, venueLocation, totalAmount, notes, status } = req.body;

        const request = await prisma.resourceSharingRequest.findFirst({
            where: {
                id,
                OR: [
                    { requestingStudioId: studioId },
                    { partnerStudioId: studioId },
                    { partner: { partnerStudioId: studioId } },
                ],
            },
            include: { payments: true },
        });

        if (!request) {
            return res.status(404).json({ error: 'Sharing request not found' });
        }

        const updateData = {};
        if (title !== undefined) updateData.title = title;
        if (startDate) updateData.startDate = new Date(startDate);
        if (endDate) updateData.endDate = new Date(endDate);
        if (callTime !== undefined) updateData.callTime = callTime;
        if (venueLocation !== undefined) updateData.venueLocation = venueLocation;
        if (notes !== undefined) updateData.notes = notes;
        if (status) updateData.status = status;

        if (totalAmount !== undefined) {
            const newTotal = Number(totalAmount);
            const totalPaid = (request.payments || []).reduce((sum, p) => sum + Number(p.amount), 0);
            updateData.totalAmount = new Prisma.Decimal(newTotal);
            updateData.pendingAmount = new Prisma.Decimal(Math.max(0, newTotal - totalPaid));
            if (totalPaid >= newTotal && newTotal > 0) {
                updateData.paymentStatus = 'paid';
            } else if (totalPaid > 0) {
                updateData.paymentStatus = 'partially_paid';
            } else {
                updateData.paymentStatus = 'unpaid';
            }
        }

        const updated = await prisma.resourceSharingRequest.update({
            where: { id },
            data: updateData,
            include: {
                partner: true,
                items: true,
                allocations: true,
                payments: true,
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'SHARING_REQUEST_UPDATED',
            entityType: 'ResourceSharingRequest',
            entityId: id,
            after: updateData,
        });

        appCache.invalidate(`sharing:${studioId}`);
        appCache.invalidate(`dashboard:${studioId}`);
        return res.json(updated);
    } catch (err) {
        next(err);
    }
}

// ==============================================================================
// 3. RESOURCE ALLOCATION & DOUBLE-BOOKING CONFLICT PREVENTION
// ==============================================================================

export async function getAvailableResources(req, res, next) {
    try {
        const studioId = req.studioId;
        const { startDate, endDate } = req.query;

        if (!startDate || !endDate) {
            return res.status(400).json({ error: 'Start date and end date are required to check resource availability' });
        }

        const start = new Date(startDate);
        const end = new Date(endDate);

        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            return res.status(400).json({ error: 'Invalid date format' });
        }

        // 1. Staff Members in current studio
        const staffMembers = await prisma.staffProfile.findMany({
            where: { studioId, status: 'active' },
            select: {
                id: true,
                name: true,
                phone: true,
                email: true,
                skills: true,
                employeeCode: true,
            },
            orderBy: { name: 'asc' },
        });

        const staffWithAvailability = await Promise.all(
            staffMembers.map(async (staff) => {
                // Check internal project events
                const eventConflicts = await prisma.projectTeam.findMany({
                    where: {
                        staffProfileId: staff.id,
                        projectEvent: {
                            eventDate: {
                                gte: new Date(new Date(start).setHours(0, 0, 0, 0)),
                                lte: new Date(new Date(end).setHours(23, 59, 59, 999)),
                            },
                        },
                    },
                    include: {
                        projectEvent: { select: { eventType: true, eventDate: true } },
                    },
                });

                // Check other shared allocations
                const sharingConflicts = await prisma.sharedResourceAllocation.findMany({
                    where: {
                        staffProfileId: staff.id,
                        status: { in: ['allocated', 'handed_over'] },
                        request: {
                            status: { in: ['accepted', 'in_progress'] },
                            startDate: { lte: end },
                            endDate: { gte: start },
                        },
                    },
                    include: {
                        request: { select: { title: true, startDate: true, endDate: true } },
                    },
                });

                const conflicts = [
                    ...eventConflicts.map(c => `Booked on internal event: ${c.projectEvent?.eventType || 'Shoot'}`),
                    ...sharingConflicts.map(c => `Booked on shared shoot: ${c.request?.title || 'Collaboration'}`),
                ];

                return {
                    id: staff.id,
                    name: staff.name,
                    fullName: staff.name,
                    role: staff.skills || 'Crew Member',
                    phone: staff.phone,
                    email: staff.email,
                    employeeCode: staff.employeeCode,
                    isAvailable: conflicts.length === 0,
                    conflicts,
                };
            })
        );

        // 2. Equipment / Assets in current studio
        const assets = await prisma.asset.findMany({
            where: {
                studioId,
                status: { notIn: ['maintenance', 'damaged', 'retired'] },
            },
            select: {
                id: true,
                assetCode: true,
                make: true,
                model: true,
                category: true,
                condition: true,
                status: true,
            },
            orderBy: { assetCode: 'asc' },
        });

        const assetsWithAvailability = await Promise.all(
            assets.map(async (asset) => {
                // Check internal asset allocations
                const internalConflicts = await prisma.assetAllocation.findMany({
                    where: {
                        assetId: asset.id,
                        status: { in: ['reserved', 'checked_out'] },
                        projectEvent: {
                            eventDate: {
                                gte: new Date(new Date(start).setHours(0, 0, 0, 0)),
                                lte: new Date(new Date(end).setHours(23, 59, 59, 999)),
                            },
                        },
                    },
                    include: {
                        projectEvent: { select: { eventType: true, eventDate: true } },
                    },
                });

                // Check shared allocations
                const sharingConflicts = await prisma.sharedResourceAllocation.findMany({
                    where: {
                        assetId: asset.id,
                        status: { in: ['allocated', 'handed_over'] },
                        request: {
                            status: { in: ['accepted', 'in_progress'] },
                            startDate: { lte: end },
                            endDate: { gte: start },
                        },
                    },
                    include: {
                        request: { select: { title: true, startDate: true, endDate: true } },
                    },
                });

                const conflicts = [
                    ...internalConflicts.map(c => `Assigned to internal shoot: ${c.projectEvent?.eventType || 'Shoot'}`),
                    ...sharingConflicts.map(c => `Assigned to shared shoot: ${c.request?.title || 'Collaboration'}`),
                ];

                return {
                    ...asset,
                    isAvailable: conflicts.length === 0,
                    conflicts,
                };
            })
        );

        return res.json({
            staff: staffWithAvailability,
            assets: assetsWithAvailability,
        });
    } catch (err) {
        next(err);
    }
}

export async function allocateResource(req, res, next) {
    try {
        const studioId = req.studioId;
        const { requestId } = req.params;
        const data = allocateResourceSchema.parse(req.body);

        const request = await prisma.resourceSharingRequest.findFirst({
            where: {
                id: requestId,
                OR: [
                    { partnerStudioId: studioId },
                    { partner: { partnerStudioId: studioId } },
                    { requestingStudioId: studioId },
                ],
            },
        });

        if (!request) {
            return res.status(404).json({ error: 'Sharing request not found or unauthorized' });
        }

        const cleanStaffId = cleanFk(data.staffProfileId);
        const cleanAssetId = cleanFk(data.assetId);
        const cleanSharingItemId = cleanFk(data.sharingItemId);

        // STRICT DOUBLE-BOOKING CHECK
        if (data.resourceType === 'staff' && cleanStaffId) {
            const staff = await prisma.staffProfile.findFirst({
                where: { id: cleanStaffId, studioId },
            });
            if (!staff) {
                return res.status(400).json({ error: 'Staff profile not found in your studio roster' });
            }

            const eventConflict = await prisma.projectTeam.findFirst({
                where: {
                    staffProfileId: cleanStaffId,
                    projectEvent: {
                        eventDate: {
                            gte: new Date(new Date(request.startDate).setHours(0, 0, 0, 0)),
                            lte: new Date(new Date(request.endDate).setHours(23, 59, 59, 999)),
                        },
                    },
                },
                include: { projectEvent: true },
            });
            if (eventConflict) {
                return res.status(400).json({
                    error: `Double-booking conflict: ${staff.name} is already assigned to "${eventConflict.projectEvent?.eventType || 'Internal Event'}" during this time window.`,
                });
            }

            const shareConflict = await prisma.sharedResourceAllocation.findFirst({
                where: {
                    staffProfileId: cleanStaffId,
                    status: { in: ['allocated', 'handed_over'] },
                    requestId: { not: requestId },
                    request: {
                        status: { in: ['accepted', 'in_progress'] },
                        startDate: { lte: request.endDate },
                        endDate: { gte: request.startDate },
                    },
                },
                include: { request: true },
            });
            if (shareConflict) {
                return res.status(400).json({
                    error: `Double-booking conflict: ${staff.name} is already allocated to another partner shoot "${shareConflict.request?.title}" during these dates.`,
                });
            }
        }

        if (data.resourceType === 'equipment' && cleanAssetId) {
            const asset = await prisma.asset.findFirst({
                where: { id: cleanAssetId, studioId },
            });
            if (!asset) {
                return res.status(400).json({ error: 'Asset not found in your equipment inventory' });
            }

            const internalConflict = await prisma.assetAllocation.findFirst({
                where: {
                    assetId: cleanAssetId,
                    status: { in: ['reserved', 'checked_out'] },
                    projectEvent: {
                        eventDate: {
                            gte: new Date(new Date(request.startDate).setHours(0, 0, 0, 0)),
                            lte: new Date(new Date(request.endDate).setHours(23, 59, 59, 999)),
                        },
                    },
                },
                include: { projectEvent: true },
            });
            if (internalConflict) {
                return res.status(400).json({
                    error: `Double-booking conflict: Equipment "${asset.make} ${asset.model} (${asset.assetCode})" is already reserved for "${internalConflict.projectEvent?.eventType || 'Shoot'}" during these dates.`,
                });
            }

            const shareConflict = await prisma.sharedResourceAllocation.findFirst({
                where: {
                    assetId: cleanAssetId,
                    status: { in: ['allocated', 'handed_over'] },
                    requestId: { not: requestId },
                    request: {
                        status: { in: ['accepted', 'in_progress'] },
                        startDate: { lte: request.endDate },
                        endDate: { gte: request.startDate },
                    },
                },
                include: { request: true },
            });
            if (shareConflict) {
                return res.status(400).json({
                    error: `Double-booking conflict: Equipment "${asset.make} ${asset.model}" is already allocated to another partner shoot "${shareConflict.request?.title}" during these dates.`,
                });
            }
        }

        const allocation = await prisma.sharedResourceAllocation.create({
            data: {
                requestId,
                sharingItemId: cleanSharingItemId,
                resourceType: data.resourceType,
                staffProfileId: cleanStaffId,
                assetId: cleanAssetId,
                assignedName: data.assignedName.trim(),
                handoverCondition: data.handoverCondition || 'good',
                conditionNotes: data.conditionNotes?.trim() || null,
                status: 'allocated',
            },
            include: {
                staffProfile: { select: { id: true, name: true, phone: true, skills: true } },
                asset: { select: { id: true, assetCode: true, make: true, model: true } },
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'SHARED_RESOURCE_ALLOCATED',
            entityType: 'SharedResourceAllocation',
            entityId: allocation.id,
            after: { assigned: allocation.assignedName, type: allocation.resourceType },
        });

        appCache.invalidate(`sharing:${studioId}`);
        return res.status(201).json(allocation);
    } catch (err) {
        next(err);
    }
}

export async function updateAllocation(req, res, next) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;
        const data = updateAllocationSchema.parse(req.body);

        const allocation = await prisma.sharedResourceAllocation.findFirst({
            where: { id },
            include: {
                request: {
                    include: { partner: true },
                },
                asset: true,
            },
        });

        if (!allocation) {
            return res.status(404).json({ error: 'Allocation record not found' });
        }

        const isParty = allocation.request.requestingStudioId === studioId ||
            allocation.request.partnerStudioId === studioId ||
            allocation.request.partner.partnerStudioId === studioId;

        if (!isParty) {
            return res.status(403).json({ error: 'Unauthorized to update allocation' });
        }

        const updatePayload = {
            status: data.status,
        };

        if (data.status === 'handed_over') {
            updatePayload.handoverAt = data.handoverAt ? new Date(data.handoverAt) : new Date();
            if (data.handoverCondition) updatePayload.handoverCondition = data.handoverCondition;
        } else if (['returned', 'damaged'].includes(data.status)) {
            updatePayload.returnAt = data.returnAt ? new Date(data.returnAt) : new Date();
            if (data.returnCondition) updatePayload.returnCondition = data.returnCondition;

            // If returned damaged, also update the equipment's condition in the partner's inventory
            if (data.returnCondition === 'damaged' && allocation.assetId) {
                await prisma.asset.update({
                    where: { id: allocation.assetId },
                    data: { condition: 'damaged', status: 'damaged' },
                });
            }
        }

        if (data.conditionNotes) {
            updatePayload.conditionNotes = data.conditionNotes;
        }

        const updated = await prisma.sharedResourceAllocation.update({
            where: { id },
            data: updatePayload,
            include: {
                staffProfile: { select: { id: true, name: true, phone: true } },
                asset: { select: { id: true, assetCode: true, make: true, model: true, condition: true } },
            },
        });

        appCache.invalidate(`sharing:${studioId}`);
        return res.json(updated);
    } catch (err) {
        next(err);
    }
}

export async function deleteAllocation(req, res, next) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;

        const allocation = await prisma.sharedResourceAllocation.findFirst({
            where: { id },
            include: { request: { include: { partner: true } } },
        });

        if (!allocation) {
            return res.status(404).json({ error: 'Allocation not found' });
        }

        if (allocation.status === 'handed_over') {
            return res.status(400).json({ error: 'Cannot remove resource that has already been handed over' });
        }

        await prisma.sharedResourceAllocation.delete({ where: { id } });
        appCache.invalidate(`sharing:${studioId}`);
        return res.json({ message: 'Resource allocation removed successfully' });
    } catch (err) {
        next(err);
    }
}

// ==============================================================================
// 4. CHARGES AND PAYMENT TRACKING
// ==============================================================================

export async function recordSharingPayment(req, res, next) {
    try {
        const studioId = req.studioId;
        const { requestId } = req.params;
        const data = recordPaymentSchema.parse(req.body);

        const request = await prisma.resourceSharingRequest.findFirst({
            where: {
                id: requestId,
                OR: [
                    { requestingStudioId: studioId },
                    { partnerStudioId: studioId },
                    { partner: { partnerStudioId: studioId } },
                ],
            },
            include: {
                partner: true,
                payments: true,
            },
        });

        if (!request) {
            return res.status(404).json({ error: 'Sharing request not found' });
        }

        const payingStudioId = request.requestingStudioId;
        const receivingStudioId = request.partnerStudioId || request.partner.partnerStudioId || null;

        const payment = await prisma.sharedResourcePayment.create({
            data: {
                requestId,
                payingStudioId,
                receivingStudioId,
                amount: new Prisma.Decimal(data.amount),
                currency: data.currency || 'INR',
                paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
                paymentType: data.paymentType,
                paymentMethod: data.paymentMethod,
                transactionReference: data.transactionReference?.trim() || null,
                status: 'completed',
                notes: data.notes?.trim() || null,
                recordedBy: req.user?.id || null,
            },
        });

        // Recalculate request financial balances
        const allPayments = await prisma.sharedResourcePayment.findMany({
            where: { requestId, status: 'completed' },
        });

        const totalPaid = allPayments.reduce((sum, p) => sum + Number(p.amount), 0);
        const advancePaid = allPayments
            .filter(p => p.paymentType === 'advance')
            .reduce((sum, p) => sum + Number(p.amount), 0);

        const totalAmount = Number(request.totalAmount);
        const pendingAmount = Math.max(0, totalAmount - totalPaid);

        let paymentStatus = 'unpaid';
        if (totalPaid >= totalAmount && totalAmount > 0) {
            paymentStatus = 'paid';
        } else if (totalPaid > 0) {
            paymentStatus = 'partially_paid';
        }

        const updatedRequest = await prisma.resourceSharingRequest.update({
            where: { id: requestId },
            data: {
                advanceAmount: new Prisma.Decimal(advancePaid),
                pendingAmount: new Prisma.Decimal(pendingAmount),
                paymentStatus,
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'SHARED_RESOURCE_PAYMENT_RECORDED',
            entityType: 'SharedResourcePayment',
            entityId: payment.id,
            after: { amount: data.amount, method: data.paymentMethod, pending: pendingAmount },
        });

        appCache.invalidate(`sharing:${studioId}`);
        appCache.invalidate(`dashboard:${studioId}`);

        return res.status(201).json({
            payment,
            requestSummary: {
                totalAmount: updatedRequest.totalAmount,
                advanceAmount: updatedRequest.advanceAmount,
                pendingAmount: updatedRequest.pendingAmount,
                paymentStatus: updatedRequest.paymentStatus,
            },
        });
    } catch (err) {
        next(err);
    }
}

export async function updateSharingPayment(req, res, next) {
    try {
        const studioId = req.studioId;
        const { paymentId } = req.params;
        const { amount, paymentType, paymentMethod, transactionReference, notes, paymentDate } = req.body;

        const payment = await prisma.sharedResourcePayment.findUnique({
            where: { id: paymentId },
            include: { request: true },
        });

        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        const isAuth = payment.request.requestingStudioId === studioId || payment.request.partnerStudioId === studioId;
        if (!isAuth) {
            return res.status(403).json({ error: 'Unauthorized to modify this payment' });
        }

        const updated = await prisma.sharedResourcePayment.update({
            where: { id: paymentId },
            data: {
                amount: amount !== undefined ? new Prisma.Decimal(amount) : payment.amount,
                paymentType: paymentType ?? payment.paymentType,
                paymentMethod: paymentMethod ?? payment.paymentMethod,
                transactionReference: transactionReference !== undefined ? transactionReference : payment.transactionReference,
                notes: notes !== undefined ? notes : payment.notes,
                paymentDate: paymentDate ? new Date(paymentDate) : payment.paymentDate,
            },
        });

        // Recalculate request financial balances
        const allPayments = await prisma.sharedResourcePayment.findMany({
            where: { requestId: payment.requestId, status: 'completed' },
        });

        const totalPaid = allPayments.reduce((sum, p) => sum + Number(p.amount), 0);
        const advancePaid = allPayments
            .filter((p) => p.paymentType === 'advance')
            .reduce((sum, p) => sum + Number(p.amount), 0);

        const totalAmount = Number(payment.request.totalAmount);
        const pendingAmount = Math.max(0, totalAmount - totalPaid);

        let paymentStatus = 'unpaid';
        if (totalPaid >= totalAmount && totalAmount > 0) {
            paymentStatus = 'paid';
        } else if (totalPaid > 0) {
            paymentStatus = 'partially_paid';
        }

        await prisma.resourceSharingRequest.update({
            where: { id: payment.requestId },
            data: {
                advanceAmount: new Prisma.Decimal(advancePaid),
                pendingAmount: new Prisma.Decimal(pendingAmount),
                paymentStatus,
            },
        });

        appCache.invalidate(`sharing:${studioId}`);
        appCache.invalidate(`dashboard:${studioId}`);
        return res.json(updated);
    } catch (err) {
        next(err);
    }
}

export async function deleteSharingPayment(req, res, next) {
    try {
        const studioId = req.studioId;
        const { paymentId } = req.params;

        const payment = await prisma.sharedResourcePayment.findUnique({
            where: { id: paymentId },
            include: { request: true },
        });

        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        const isAuth = payment.request.requestingStudioId === studioId || payment.request.partnerStudioId === studioId;
        if (!isAuth) {
            return res.status(403).json({ error: 'Unauthorized to delete this payment' });
        }

        await prisma.sharedResourcePayment.delete({
            where: { id: paymentId },
        });

        // Recalculate request financial balances
        const allPayments = await prisma.sharedResourcePayment.findMany({
            where: { requestId: payment.requestId, status: 'completed' },
        });

        const totalPaid = allPayments.reduce((sum, p) => sum + Number(p.amount), 0);
        const advancePaid = allPayments
            .filter((p) => p.paymentType === 'advance')
            .reduce((sum, p) => sum + Number(p.amount), 0);

        const totalAmount = Number(payment.request.totalAmount);
        const pendingAmount = Math.max(0, totalAmount - totalPaid);

        let paymentStatus = 'unpaid';
        if (totalPaid >= totalAmount && totalAmount > 0) {
            paymentStatus = 'paid';
        } else if (totalPaid > 0) {
            paymentStatus = 'partially_paid';
        }

        await prisma.resourceSharingRequest.update({
            where: { id: payment.requestId },
            data: {
                advanceAmount: new Prisma.Decimal(advancePaid),
                pendingAmount: new Prisma.Decimal(pendingAmount),
                paymentStatus,
            },
        });

        appCache.invalidate(`sharing:${studioId}`);
        appCache.invalidate(`dashboard:${studioId}`);
        return res.json({ message: 'Payment deleted successfully' });
    } catch (err) {
        next(err);
    }
}

// ==============================================================================
// 5. DASHBOARD & REPORTING METRICS
// ==============================================================================

export async function getSharingDashboard(req, res, next) {
    try {
        const studioId = req.studioId;

        const cacheKey = `sharing:dashboard:${studioId}`;
        const cached = appCache.get(cacheKey);
        if (cached) {
            return res.json(cached);
        }

        // Run aggregations concurrently with Promise.all
        const [outgoingRequests, incomingRequests, totalPartners] = await Promise.all([
            prisma.resourceSharingRequest.findMany({
                where: { requestingStudioId: studioId },
                select: {
                    id: true,
                    status: true,
                    totalAmount: true,
                    pendingAmount: true,
                    paymentStatus: true,
                },
            }),
            prisma.resourceSharingRequest.findMany({
                where: {
                    OR: [
                        { partnerStudioId: studioId },
                        { partner: { partnerStudioId: studioId } },
                    ],
                },
                select: {
                    id: true,
                    status: true,
                    totalAmount: true,
                    pendingAmount: true,
                    paymentStatus: true,
                },
            }),
            prisma.partnerStudio.count({
                where: { studioId, status: 'active' },
            }),
        ]);

        const activeCollaborations = [
            ...outgoingRequests.filter(r => ['accepted', 'in_progress'].includes(r.status)),
            ...incomingRequests.filter(r => ['accepted', 'in_progress'].includes(r.status)),
        ].length;

        // Total payable by this studio (outgoing requests)
        const totalPayable = outgoingRequests.reduce((sum, r) => sum + Number(r.totalAmount || 0), 0);
        const pendingPayable = outgoingRequests.reduce((sum, r) => sum + Number(r.pendingAmount || 0), 0);

        // Total receivable by this studio (incoming requests fulfilled)
        const totalReceivable = incomingRequests.reduce((sum, r) => sum + Number(r.totalAmount || 0), 0);
        const pendingReceivable = incomingRequests.reduce((sum, r) => sum + Number(r.pendingAmount || 0), 0);

        const responseData = {
            totalPartners,
            activeCollaborations,
            outgoing: {
                total: outgoingRequests.length,
                pending: outgoingRequests.filter(r => r.status === 'pending').length,
                active: outgoingRequests.filter(r => ['accepted', 'in_progress'].includes(r.status)).length,
                completed: outgoingRequests.filter(r => r.status === 'completed').length,
                totalPayable,
                pendingPayable,
            },
            incoming: {
                total: incomingRequests.length,
                pending: incomingRequests.filter(r => r.status === 'pending').length,
                active: incomingRequests.filter(r => ['accepted', 'in_progress'].includes(r.status)).length,
                completed: incomingRequests.filter(r => r.status === 'completed').length,
                totalReceivable,
                pendingReceivable,
            },
        };

        appCache.set(cacheKey, responseData, 600);
        return res.json(responseData);
    } catch (err) {
        next(err);
    }
}

export async function deleteSharingRequest(req, res, next) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;

        const request = await prisma.resourceSharingRequest.findFirst({
            where: {
                id,
                OR: [
                    { requestingStudioId: studioId },
                    { partnerStudioId: studioId },
                ],
            },
        });

        if (!request) {
            return res.status(404).json({ error: 'Sharing record not found or unauthorized' });
        }

        // Cascading hard delete: remove allocations, items, payments, and request record
        await prisma.$transaction(async (tx) => {
            await tx.sharedResourceAllocation.deleteMany({
                where: { requestId: id },
            });
            await tx.resourceSharingItem.deleteMany({
                where: { requestId: id },
            });
            await tx.sharedResourcePayment.deleteMany({
                where: { requestId: id },
            });
            await tx.resourceSharingRequest.delete({
                where: { id },
            });
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'RESOURCE_SHARING_RECORD_DELETED',
            entityType: 'ResourceSharingRequest',
            entityId: id,
            before: { title: request.title },
        });

        appCache.invalidateStudio(studioId);
        appCache.invalidate(`sharing:${studioId}`);
        return res.json({ message: 'Resource sharing record removed permanently from database' });
    } catch (err) {
        next(err);
    }
}
