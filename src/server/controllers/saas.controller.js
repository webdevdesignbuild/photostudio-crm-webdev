import { prisma } from '../prisma.js';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { logAudit } from '../utils/auditLogger.js';
import { appCache } from '../utils/cache.js';
import { isValidEmail, isValidPhone } from '../utils/validation.js';
import { isValidUpiId } from '../services/upi.service.js';
import {
    getStudioSubscriptionWithStatus,
    recordSubscriptionEvent,
    extendSubscription,
    changeSubscriptionPlan,
    recordManualPayment,
    verifySubscriptionPayment,
    getPlatformSettings,
} from '../services/subscription.service.js';

/**
 * 1. Super Admin Dashboard Metrics
 */
export async function getSaasOverview(req, res) {
    const cached = appCache.get('saas:overview');
    if (cached) {
        return res.json(cached);
    }
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const in15Days = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [
        totalStudios,
        activeStudios,
        totalUsers,
        totalProjects,
        totalInvoices,
        plans,
        verifiedPayments,
        pendingPayments,
        expiringIn7,
        expiringIn15,
        expiringIn30,
        recentStudios,
        recentEvents,
    ] = await Promise.all([
        prisma.studio.count(),
        prisma.studio.count({ where: { status: 'active' } }),
        prisma.user.count(),
        prisma.project.count(),
        prisma.invoice.count(),
        prisma.subscriptionPlan.findMany({
            where: { isArchived: false },
            include: { _count: { select: { subscriptions: true } } },
            orderBy: { sortOrder: 'asc' },
        }),
        prisma.subscriptionPayment.findMany({
            where: { status: 'verified' },
            select: { amount: true, currency: true },
        }),
        prisma.subscriptionPayment.findMany({
            where: { status: 'pending' },
            include: {
                studio: { select: { id: true, name: true, slug: true } },
                subscription: { include: { plan: true } },
            },
            orderBy: { paymentDate: 'desc' },
        }),
        prisma.subscription.count({
            where: {
                status: 'active',
                endsAt: { gte: now, lte: in7Days },
            },
        }),
        prisma.subscription.count({
            where: {
                status: 'active',
                endsAt: { gte: now, lte: in15Days },
            },
        }),
        prisma.subscription.count({
            where: {
                status: 'active',
                endsAt: { gte: now, lte: in30Days },
            },
        }),
        prisma.studio.findMany({
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: {
                subscriptions: {
                    include: { plan: true },
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
            },
        }),
        prisma.subscriptionEvent.findMany({
            take: 10,
            orderBy: { createdAt: 'desc' },
            include: {
                studio: { select: { id: true, name: true } },
            },
        }),
    ]);

    const totalRevenue = verifiedPayments.reduce((sum, p) => sum + Number(p.amount), 0);

    const overviewData = {
        metrics: {
            totalStudios,
            activeStudios,
            totalUsers,
            totalProjects,
            totalInvoices,
            totalRevenue,
            pendingPaymentsCount: pendingPayments.length,
            expiring: {
                in7Days: expiringIn7,
                in15Days: expiringIn15,
                in30Days: expiringIn30,
            },
        },
        plans,
        pendingPayments,
        recentStudios,
        recentEvents,
    };

    appCache.set('saas:overview', overviewData, 30);
    return res.json(overviewData);
}

/**
 * 2. Get Studios with Search, Filter & Pagination
 */
export async function getStudios(req, res) {
    const { search, status, planId, page = '1', limit = '20' } = req.query;

    const cacheKey = `saas:studios:${search || ''}:${status || 'all'}:${planId || 'all'}:${page}:${limit}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    const whereClause = {};

    if (status && status !== 'all') {
        whereClause.status = status;
    }

    if (planId && planId !== 'all') {
        whereClause.subscriptions = {
            some: { planId },
        };
    }

    if (search) {
        const q = String(search).trim();
        whereClause.OR = [
            { name: { contains: q } },
            { slug: { contains: q } },
            { email: { contains: q } },
            { phone: { contains: q } },
            { city: { contains: q } },
        ];
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const take = parseInt(limit, 10);

    const [studios, total] = await Promise.all([
        prisma.studio.findMany({
            where: whereClause,
            include: {
                subscriptions: {
                    include: { plan: true },
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
                _count: {
                    select: {
                        clients: true,
                        projects: true,
                        studioUsers: true,
                        assets: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
            skip,
            take,
        }),
        prisma.studio.count({ where: whereClause }),
    ]);

    const responseData = {
        data: studios,
        pagination: {
            total,
            page: parseInt(page, 10),
            limit: take,
            totalPages: Math.ceil(total / take),
        },
    };
    appCache.set(cacheKey, responseData, 45);
    return res.json(responseData);
}

/**
 * 3. Get Studio Detail by ID (Including owner, full subscription history, invoices, payments, events)
 */
export async function getStudioById(req, res) {
    const { id } = req.params;

    const studio = await prisma.studio.findUnique({
        where: { id },
        include: {
            studioUsers: {
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            lastLoginAt: true,
                            status: true,
                        },
                    },
                },
            },
            subscriptions: {
                include: {
                    plan: true,
                    invoices: {
                        orderBy: { issueDate: 'desc' },
                    },
                    payments: {
                        orderBy: { paymentDate: 'desc' },
                    },
                    events: {
                        orderBy: { createdAt: 'desc' },
                    },
                },
                orderBy: { createdAt: 'desc' },
            },
            _count: {
                select: {
                    clients: true,
                    projects: true,
                    staffProfiles: true,
                    assets: true,
                    invoices: true,
                },
            },
        },
    });

    if (!studio) {
        return res.status(404).json({ error: 'Studio not found' });
    }

    const subDetails = await getStudioSubscriptionWithStatus(studio.id);

    return res.json({
        ...studio,
        effectiveSubscription: subDetails,
    });
}

/**
 * 4. Super Admin Manual Studio Creation
 */
const createStudioSchema = z.object({
    studioName: z.string().min(2),
    studioSlug: z.string().min(2),
    studioEmail: z.string().trim().email('Invalid studio email address'),
    studioPhone: z.string().optional().nullable().refine((val) => !val || !val.trim() || isValidPhone(val), {
        message: 'Invalid studio phone number format.',
    }),
    address: z.string().optional(),
    city: z.string().default('Bengaluru'),
    timezone: z.string().default('Asia/Kolkata'),
    ownerName: z.string().min(2),
    ownerEmail: z.string().trim().email('Invalid owner email address'),
    password: z.string().min(6),
    planId: z.string(),
    billingInterval: z.enum(['yearly', 'monthly', 'custom']).default('yearly'),
    customPrice: z.number().optional(),
    trialDays: z.number().default(14),
    complimentaryDays: z.number().default(0),
    isPrePaid: z.boolean().default(false),
});

export async function createStudio(req, res) {
    const data = createStudioSchema.parse(req.body);

    const existingUser = await prisma.user.findUnique({ where: { email: data.ownerEmail } });
    if (existingUser) {
        return res.status(400).json({ error: 'User with this email already exists.' });
    }

    const existingStudio = await prisma.studio.findUnique({ where: { slug: data.studioSlug } });
    if (existingStudio) {
        return res.status(400).json({ error: 'Studio slug is already taken.' });
    }

    const plan = await prisma.subscriptionPlan.findUnique({ where: { id: data.planId } });
    if (!plan) {
        return res.status(400).json({ error: 'Subscription plan not found.' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const priceSnapshot = data.customPrice !== undefined ? new Prisma.Decimal(data.customPrice) : plan.price;

    const startsAt = new Date();
    const durationDays = data.billingInterval === 'monthly' ? 30 : 365;
    const endsAt = new Date(startsAt.getTime() + (durationDays + data.complimentaryDays) * 24 * 60 * 60 * 1000);
    const graceEndsAt = new Date(endsAt.getTime() + 7 * 24 * 60 * 60 * 1000);

    const result = await prisma.$transaction(async (tx) => {
        const studio = await tx.studio.create({
            data: {
                name: data.studioName,
                slug: data.studioSlug,
                email: data.studioEmail,
                phone: data.studioPhone,
                address: data.address,
                city: data.city,
                timezone: data.timezone,
                status: 'active',
            },
        });

        const user = await tx.user.create({
            data: {
                name: data.ownerName,
                email: data.ownerEmail,
                passwordHash,
                systemRole: 'user',
                status: 'active',
            },
        });

        await tx.studioUser.create({
            data: {
                studioId: studio.id,
                userId: user.id,
                role: 'owner',
                status: 'active',
            },
        });

        const subscription = await tx.subscription.create({
            data: {
                studioId: studio.id,
                planId: plan.id,
                status: 'active',
                startsAt,
                endsAt,
                nextRenewalDate: endsAt,
                gracePeriodEndsAt: graceEndsAt,
                priceSnapshot,
                currency: plan.currency,
                billingInterval: data.billingInterval,
                autoRenew: true,
            },
        });

        const invoiceNumber = `SUB-INV-${Date.now().toString().slice(-6)}`;
        const invoice = await tx.subscriptionInvoice.create({
            data: {
                subscriptionId: subscription.id,
                studioId: studio.id,
                planId: plan.id,
                invoiceNumber,
                amount: priceSnapshot,
                currency: plan.currency,
                status: data.isPrePaid ? 'paid' : 'pending',
                dueDate: endsAt,
                paidAt: data.isPrePaid ? new Date() : null,
                notes: `Initial ${data.billingInterval} subscription for ${studio.name}`,
            },
        });

        if (data.isPrePaid) {
            await tx.subscriptionPayment.create({
                data: {
                    subscriptionId: subscription.id,
                    subscriptionInvoiceId: invoice.id,
                    studioId: studio.id,
                    amount: priceSnapshot,
                    currency: plan.currency,
                    provider: 'manual',
                    paymentMethod: 'bank_transfer',
                    providerReference: `ADMIN-INIT-${Date.now().toString().slice(-4)}`,
                    status: 'verified',
                    paymentDate: new Date(),
                    paidAt: new Date(),
                    recordedByUserId: req.user?.id,
                    verifiedByUserId: req.user?.id,
                    verifiedAt: new Date(),
                    notes: 'Pre-paid during manual studio onboarding by Super Admin',
                },
            });
        }

        await tx.subscriptionEvent.create({
            data: {
                studioId: studio.id,
                subscriptionId: subscription.id,
                actorUserId: req.user?.id,
                eventType: 'CREATED',
                reason: `Studio created manually by Super Admin with plan ${plan.name} (${data.billingInterval})`,
                afterJson: JSON.stringify({ plan: plan.name, price: priceSnapshot, endsAt }),
            },
        });

        return { studio, user, subscription };
    }, {
        maxWait: 15000,
        timeout: 30000,
    });

    appCache.invalidate('saas:studios');
    appCache.invalidate('saas:overview');

    return res.status(201).json(result);
}

/**
 * 5. Update Studio Profile
 */
export async function updateStudio(req, res) {
    const { id } = req.params;
    const { name, email, phone, address, city, timezone } = req.body;

    const updated = await prisma.studio.update({
        where: { id },
        data: {
            ...(name ? { name } : {}),
            ...(email ? { email } : {}),
            ...(phone !== undefined ? { phone } : {}),
            ...(address !== undefined ? { address } : {}),
            ...(city !== undefined ? { city } : {}),
            ...(timezone ? { timezone } : {}),
        },
    });

    await logAudit({
        studioId: id,
        actorUserId: req.user?.id,
        action: 'STUDIO_PROFILE_UPDATED',
        entityType: 'Studio',
        entityId: id,
        after: { name: updated.name, email: updated.email },
    });

    return res.json(updated);
}

/**
 * 6. Update Studio Status (Active, Suspended, Trial) with Mandatory Reason
 */
export async function updateStudioStatus(req, res) {
    const { id } = req.params;
    const { status, reason } = req.body;

    if (!['active', 'suspended', 'trial'].includes(status)) {
        return res.status(400).json({ error: 'Invalid studio status.' });
    }

    if (!reason || !reason.trim()) {
        return res.status(400).json({ error: 'A mandatory reason is required to change studio status.' });
    }

    const studio = await prisma.studio.findUnique({
        where: { id },
        include: { subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    if (!studio) {
        return res.status(404).json({ error: 'Studio not found' });
    }

    const oldStatus = studio.status;

    const updated = await prisma.$transaction(async (tx) => {
        const s = await tx.studio.update({
            where: { id },
            data: { status },
        });

        if (studio.subscriptions[0]) {
            const subId = studio.subscriptions[0].id;
            await tx.subscription.update({
                where: { id: subId },
                data: {
                    status: status === 'suspended' ? 'suspended' : 'active',
                },
            });

            await tx.subscriptionEvent.create({
                data: {
                    studioId: id,
                    subscriptionId: subId,
                    actorUserId: req.user?.id,
                    eventType: status === 'suspended' ? 'SUSPENDED' : 'REACTIVATED',
                    reason: reason.trim(),
                    beforeJson: JSON.stringify({ studioStatus: oldStatus }),
                    afterJson: JSON.stringify({ studioStatus: status }),
                },
            });
        }

        return s;
    }, {
        maxWait: 15000,
        timeout: 30000,
    });

    appCache.invalidate('saas:studios');
    appCache.invalidate('saas:overview');

    return res.json(updated);
}

/**
 * 7. Extend Subscription Dates (with Mandatory Reason)
 */
export async function extendStudioSubscription(req, res) {
    const { id } = req.params;
    const { newEndsAt, complimentaryDays = 0, reason } = req.body;

    if (!reason || !reason.trim()) {
        return res.status(400).json({ error: 'A mandatory reason is required to extend subscription.' });
    }

    try {
        const updated = await extendSubscription({
            studioId: id,
            newEndsAt,
            actorUserId: req.user?.id,
            reason,
            complimentaryDays: Number(complimentaryDays),
        });

        appCache.invalidate('saas:studios');
        appCache.invalidate('saas:overview');

        return res.json(updated);
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
}

/**
 * 8. Change Studio Plan (with Mandatory Reason)
 */
export async function changeStudioPlan(req, res) {
    const { id } = req.params;
    const { newPlanId, reason, keepAgreedPrice = true } = req.body;

    if (!reason || !reason.trim()) {
        return res.status(400).json({ error: 'A mandatory reason is required to change subscription plan.' });
    }

    try {
        const updated = await changeSubscriptionPlan({
            studioId: id,
            newPlanId,
            actorUserId: req.user?.id,
            reason,
            keepAgreedPrice,
        });

        appCache.invalidate('saas:studios');
        appCache.invalidate('saas:overview');

        return res.json(updated);
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
}

/**
 * 9. Super Admin Manual Payment Verification or Rejection
 */
export async function handlePaymentVerification(req, res) {
    const { paymentId } = req.params;
    const { approved, rejectionReason } = req.body;

    try {
        const result = await verifySubscriptionPayment({
            paymentId,
            verifiedByUserId: req.user?.id,
            approved: Boolean(approved),
            rejectionReason,
        });

        appCache.invalidate('saas:studios');
        appCache.invalidate('saas:overview');

        return res.json(result);
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
}

/**
 * 10. Plans CRUD (Super Admin)
 */
export async function getPlans(req, res) {
    const plans = await prisma.subscriptionPlan.findMany({
        orderBy: { sortOrder: 'asc' },
        include: {
            _count: {
                select: { subscriptions: true },
            },
        },
    });

    return res.json(plans);
}

const planSchema = z.object({
    name: z.string().min(2),
    slug: z.string().min(2),
    description: z.string().optional(),
    price: z.number().positive(),
    currency: z.string().default('INR'),
    billingInterval: z.enum(['yearly', 'monthly', 'custom']).default('yearly'),
    trialDays: z.number().default(14),
    maxStaff: z.number().default(5),
    maxProjects: z.number().default(50),
    maxStorageLinks: z.number().default(100),
    features: z.array(z.string()).default([]),
    renewalTerms: z.string().optional(),
    sortOrder: z.number().default(0),
    isActive: z.boolean().default(true),
});

export async function createPlan(req, res) {
    const data = planSchema.parse(req.body);

    const existing = await prisma.subscriptionPlan.findUnique({
        where: { slug: data.slug },
    });
    if (existing) {
        return res.status(400).json({ error: 'A plan with this slug already exists.' });
    }

    const plan = await prisma.subscriptionPlan.create({
        data: {
            name: data.name,
            slug: data.slug,
            description: data.description,
            price: new Prisma.Decimal(data.price),
            currency: data.currency,
            billingInterval: data.billingInterval,
            trialDays: data.trialDays,
            maxStaff: data.maxStaff,
            maxProjects: data.maxProjects,
            maxStorageLinks: data.maxStorageLinks,
            featuresJson: JSON.stringify(data.features),
            renewalTerms: data.renewalTerms,
            sortOrder: data.sortOrder,
            isActive: data.isActive,
        },
    });

    appCache.invalidate('plans:public');
    appCache.invalidate('saas:overview');
    return res.status(201).json(plan);
}

export async function updatePlan(req, res) {
    const { id } = req.params;
    const data = planSchema.partial().parse(req.body);

    const plan = await prisma.subscriptionPlan.update({
        where: { id },
        data: {
            ...(data.name ? { name: data.name } : {}),
            ...(data.slug ? { slug: data.slug } : {}),
            ...(data.description !== undefined ? { description: data.description } : {}),
            ...(data.price !== undefined ? { price: new Prisma.Decimal(data.price) } : {}),
            ...(data.currency ? { currency: data.currency } : {}),
            ...(data.billingInterval ? { billingInterval: data.billingInterval } : {}),
            ...(data.trialDays !== undefined ? { trialDays: data.trialDays } : {}),
            ...(data.maxStaff !== undefined ? { maxStaff: data.maxStaff } : {}),
            ...(data.maxProjects !== undefined ? { maxProjects: data.maxProjects } : {}),
            ...(data.maxStorageLinks !== undefined ? { maxStorageLinks: data.maxStorageLinks } : {}),
            ...(data.features !== undefined ? { featuresJson: JSON.stringify(data.features) } : {}),
            ...(data.renewalTerms !== undefined ? { renewalTerms: data.renewalTerms } : {}),
            ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
            ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
    });

    appCache.invalidate('plans:public');
    appCache.invalidate('saas:overview');
    return res.json(plan);
}

export async function archivePlan(req, res) {
    const { id } = req.params;
    const plan = await prisma.subscriptionPlan.findUnique({ where: { id } });
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const updated = await prisma.subscriptionPlan.update({
        where: { id },
        data: {
            isArchived: !plan.isArchived,
            isActive: plan.isArchived ? true : false,
        },
    });

    appCache.invalidate('plans:public');
    appCache.invalidate('saas:overview');
    return res.json(updated);
}

/**
 * 11. Platform Settings
 */
export async function getPlatformSettingsHandler(req, res) {
    const settings = await getPlatformSettings();
    return res.json(settings);
}

export async function updatePlatformSettingsHandler(req, res) {
    const updates = req.body;
    if (!updates || typeof updates !== 'object') {
        return res.status(400).json({ error: 'Invalid settings payload' });
    }

    for (const [key, value] of Object.entries(updates)) {
        await prisma.platformSetting.upsert({
            where: { settingKey: key },
            update: { settingValueJson: JSON.stringify(value) },
            create: { settingKey: key, settingValueJson: JSON.stringify(value) },
        });
    }

    const current = await getPlatformSettings();
    return res.json(current);
}

/**
 * 12. Studio Self-Service Subscription Management (Studio Owner)
 */
export async function getMyStudioSubscription(req, res) {
    const studioId = req.studioId;
    if (!studioId) return res.status(400).json({ error: 'Studio context required' });

    const subDetails = await getStudioSubscriptionWithStatus(studioId);
    if (!subDetails) {
        return res.status(404).json({ error: 'Studio subscription not found' });
    }

    const platformSettings = await getPlatformSettings();

    // Fetch usage counts
    const [staffCount, projectsCount, linksCount] = await Promise.all([
        prisma.staffProfile.count({ where: { studioId, status: 'active' } }),
        prisma.project.count({ where: { studioId } }),
        prisma.projectLink.count({ where: { studioId } }),
    ]);

    return res.json({
        ...subDetails,
        paymentInstructions: platformSettings.paymentInstructions,
        usage: {
            staff: { current: staffCount, max: subDetails.plan?.maxStaff || 5 },
            projects: { current: projectsCount, max: subDetails.plan?.maxProjects || 50 },
            links: { current: linksCount, max: subDetails.plan?.maxStorageLinks || 100 },
        },
    });
}

/**
 * 13. Studio Owner Submits Manual Payment Reference
 */
export async function submitStudioManualPayment(req, res) {
    const studioId = req.studioId;
    const { amount, paymentMethod = 'upi', reference, notes } = req.body;

    if (!reference || !reference.trim()) {
        return res.status(400).json({ error: 'A transaction reference / UPI UTR is required.' });
    }

    const subDetails = await getStudioSubscriptionWithStatus(studioId);
    if (!subDetails || !subDetails.subscription) {
        return res.status(400).json({ error: 'No subscription found for this studio.' });
    }

    try {
        const result = await recordManualPayment({
            studioId,
            subscriptionId: subDetails.subscription.id,
            amount: amount || subDetails.subscription.priceSnapshot,
            paymentMethod,
            reference: reference.trim(),
            notes: notes || '',
            recordedByUserId: req.user?.id,
            autoVerify: false,
        });

        return res.status(201).json({
            message: 'Payment submission received and pending verification by platform admin.',
            payment: result.payment,
            invoice: result.invoice,
        });
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
}

/**
 * 14. Public API: Get Active Plans for Pricing Page
 */
export async function getPublicPlans(req, res) {
    const cached = appCache.get('plans:public');
    if (cached) {
        return res.json(cached);
    }

    const plans = await prisma.subscriptionPlan.findMany({
        where: {
            isActive: true,
            isArchived: false,
        },
        orderBy: { sortOrder: 'asc' },
    });

    // Parse featuresJson for each plan
    const formatted = plans.map((p) => {
        let features = [];
        try {
            features = p.featuresJson ? JSON.parse(p.featuresJson) : [];
        } catch {
            features = [];
        }
        return {
            id: p.id,
            name: p.name,
            slug: p.slug,
            description: p.description,
            price: Number(p.price),
            currency: p.currency,
            billingInterval: p.billingInterval,
            trialDays: p.trialDays,
            maxStaff: p.maxStaff,
            maxProjects: p.maxProjects,
            maxStorageLinks: p.maxStorageLinks,
            features,
            renewalTerms: p.renewalTerms,
            sortOrder: p.sortOrder,
        };
    });

    const settings = await getPlatformSettings();

    const responseData = {
        plans: formatted,
        platform: {
            publicRegistrationEnabled: settings.publicRegistrationEnabled,
            defaultCurrency: settings.defaultCurrency,
            supportEmail: settings.supportEmail,
        },
    };

    appCache.set('plans:public', responseData, 120);
    return res.json(responseData);
}

/**
 * 15. Studio Settings (Studio Owner/Admin)
 */
export async function getStudioSettings(req, res) {
    const studioId = req.studioId;
    const cacheKey = `studio:settings:${studioId}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }
    const [studio, settingsList] = await Promise.all([
        prisma.studio.findUnique({
            where: { id: studioId },
            include: {
                subscriptions: {
                    include: { plan: true },
                    take: 1,
                },
            },
        }),
        prisma.studioSetting.findMany({
            where: { studioId },
        }),
    ]);
    if (!studio) {
        return res.status(404).json({ error: 'Studio not found' });
    }

    const customSettings = {};
    for (const s of settingsList) {
        try {
            customSettings[s.settingKey] = JSON.parse(s.settingValueJson);
        } catch {
            customSettings[s.settingKey] = s.settingValueJson;
        }
    }
    const responseData = {
        ...studio,
        gstNumber: studio.gstNumber || customSettings.gstNumber || null,
        businessType: studio.businessType || customSettings.businessType || 'studio',
        logoUrl: studio.logoUrl || customSettings.logoUrl || null,
        upiId: studio.upiId || customSettings.upiId || null,
        upiPayeeName: studio.upiPayeeName || customSettings.upiPayeeName || studio.name,
        customSettings,
    };
    appCache.set(cacheKey, responseData, 600);
    return res.json(responseData);
}

export async function updateStudioSettings(req, res) {
    const studioId = req.studioId;
    const { name, phone, address, city, timezone, email, gstNumber, businessType, logoUrl, upiId, upiPayeeName, customSettings } = req.body;

    if (email && !isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter a valid official studio email address.' });
    }
    if (phone && !isValidPhone(phone)) {
        return res.status(400).json({ error: 'Please enter a valid studio phone number (10 digits for India or international format).' });
    }
    if (customSettings?.emailSenderAddress && !isValidEmail(customSettings.emailSenderAddress)) {
        return res.status(400).json({ error: 'Please enter a valid reminder sender email address.' });
    }
    const targetUpiId = upiId !== undefined ? upiId : customSettings?.upiId;
    if (targetUpiId && String(targetUpiId).trim() !== '' && !isValidUpiId(String(targetUpiId).trim())) {
        return res.status(400).json({ error: 'Please enter a valid UPI ID (e.g. photographer@okaxis).' });
    }
    const targetGst = gstNumber !== undefined ? gstNumber : customSettings?.gstNumber;
    const targetLogo = logoUrl !== undefined ? logoUrl : customSettings?.logoUrl;
    const targetPayeeName = upiPayeeName !== undefined ? upiPayeeName : customSettings?.upiPayeeName;
    const targetBusinessType = businessType !== undefined ? businessType : customSettings?.businessType;

    const updatedStudio = await prisma.$transaction(async (tx) => {
        const updated = await tx.studio.update({
            where: { id: studioId },
            data: {
                ...(name ? { name } : {}),
                ...(email ? { email } : {}),
                ...(phone !== undefined ? { phone } : {}),
                ...(address !== undefined ? { address } : {}),
                ...(city !== undefined ? { city } : {}),
                ...(timezone ? { timezone } : {}),
                ...(targetBusinessType && ['studio', 'freelancer'].includes(targetBusinessType)
                    ? { businessType: targetBusinessType }
                    : {}),
                ...(targetLogo !== undefined ? { logoUrl: targetLogo ? String(targetLogo).trim() : null } : {}),
                ...(targetUpiId !== undefined ? { upiId: targetUpiId ? String(targetUpiId).trim() : null } : {}),
                ...(targetPayeeName !== undefined ? { upiPayeeName: targetPayeeName ? String(targetPayeeName).trim() : null } : {}),
                ...(targetGst !== undefined ? { gstNumber: targetGst ? String(targetGst).trim() : null } : {}),
            },
        });
        if (customSettings && typeof customSettings === 'object') {
            for (const [key, value] of Object.entries(customSettings)) {
                await tx.studioSetting.upsert({
                    where: {
                        studioId_settingKey: {
                            studioId,
                            settingKey: key,
                        },
                    },
                    update: {
                        settingValueJson: JSON.stringify(value),
                    },
                    create: {
                        studioId,
                        settingKey: key,
                        settingValueJson: JSON.stringify(value),
                    },
                });
            }
        }
        return updated;
    }, {
        maxWait: 15000,
        timeout: 30000,
    });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'STUDIO_SETTINGS_UPDATED',
        entityType: 'Studio',
        entityId: studioId,
        after: { name: updatedStudio.name, timezone: updatedStudio.timezone, customSettings },
    });
    appCache.invalidateStudio(studioId);
    appCache.invalidate('auth:me');
    if (req.user?.id) {
        appCache.del(`auth:session:${req.user.id}`);
    }

    return res.json(updatedStudio);
}
