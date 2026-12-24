import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { config } from '../config/index.js';
import { logAudit } from '../utils/auditLogger.js';
import { appCache } from '../utils/cache.js';
import { isValidEmail, isValidPhone } from '../utils/validation.js';
import { ensureDefaultCategories } from '../services/expense.service.js';

const loginSchema = z.object({
    email: z.string().trim().email('Invalid email address format'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
});
const registerStudioSchema = z.object({
    studioName: z.string().trim().min(2, 'Studio name must be at least 2 characters'),
    studioSlug: z.string().trim().min(2, 'Studio slug must be at least 2 characters'),
    studioEmail: z.string().trim().email('Invalid studio email address'),
    studioPhone: z.string().optional().nullable().refine((val) => !val || !val.trim() || isValidPhone(val), {
        message: 'Invalid studio phone number format. Must be a 10-digit Indian phone or 7-15 digits international number.',
    }),
    address: z.string().optional(),
    city: z.string().default('Bengaluru'),
    ownerName: z.string().trim().min(2, 'Owner name must be at least 2 characters'),
    ownerEmail: z.string().trim().email('Invalid owner email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    timezone: z.string().default('Asia/Kolkata'),
    businessType: z.enum(['studio', 'freelancer']).default('studio'),
    planId: z.string().optional(),
    billingInterval: z.enum(['yearly', 'monthly', 'custom']).default('yearly'),
});
export async function login(req, res) {
    try {
        const { email, password } = loginSchema.parse(req.body);

        // Resilience: retry findUnique up to 3 times if remote Hostinger DB drops idle connection
        let user = null;
        let lastDbErr = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                user = await prisma.user.findUnique({
                    where: { email },
                    include: {
                        studioUsers: {
                            where: { status: 'active' },
                            include: {
                                studio: {
                                    include: {
                                        studioSettings: true,
                                    },
                                },
                            },
                        },
                    },
                });
                break;
            } catch (err) {
                lastDbErr = err;
                console.warn(`[AUTH] Login DB query attempt ${attempt}/3 failed: ${err.message}. Reconnecting...`);
                try {
                    await prisma.$connect();
                } catch {
                    // Ignore reconnect ping error
                }
                if (attempt < 3) {
                    await new Promise((resolve) => setTimeout(resolve, 300));
                }
            }
        }

        if (!user && lastDbErr) {
            throw lastDbErr;
        }

        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
        if (!isPasswordValid) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        // Resilient non-blocking update of last login timestamp - never fail authentication if this fails
        prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
        }).catch((err) => {
            console.warn('[AUTH] Non-fatal lastLoginAt update error:', err.message);
        });
        const accessToken = jwt.sign(
            { userId: user.id, email: user.email, systemRole: user.systemRole },
            config.jwt.secret,
            { expiresIn: config.jwt.expiresIn || '15d' }
        );
        const refreshToken = jwt.sign(
            { userId: user.id, email: user.email },
            config.jwt.refreshSecret,
            { expiresIn: config.jwt.refreshExpiresIn || '30d' }
        );
        const studios = user.studioUsers.map((su) => {
            const customSettings = {};
            for (const s of su.studio.studioSettings || []) {
                try {
                    customSettings[s.settingKey] = JSON.parse(s.settingValueJson);
                } catch {
                    customSettings[s.settingKey] = s.settingValueJson;
                }
            }
            return {
                studioId: su.studioId,
                studioName: su.studio.name,
                studioSlug: su.studio.slug,
                businessType: su.studio.businessType || 'studio',
                logoUrl: su.studio.logoUrl || customSettings?.logoUrl || null,
                upiId: su.studio.upiId || customSettings?.upiId || null,
                upiPayeeName: su.studio.upiPayeeName || customSettings?.upiPayeeName || su.studio.name,
                role: su.role,
                timezone: su.studio.timezone,
                gstNumber: su.studio.gstNumber || customSettings?.gstNumber || null,
                address: su.studio.address || null,
                city: su.studio.city || null,
                phone: su.studio.phone || null,
                email: su.studio.email || null,
                customSettings,
            };
        });
        return res.json({
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                systemRole: user.systemRole,
            },
            studios,
            activeStudio: studios[0] || null,
            accessToken,
            refreshToken,
        });
    } catch (err) {
        if (err.name === 'ZodError') {
            return res.status(400).json({ error: 'Invalid email or password format' });
        }
        console.error('Login error:', err);
        const isDbError = err.message?.includes('database') || 
                          err.message?.includes('Can\'t reach') || 
                          err.code === 'P1001' || 
                          err.code === 'P1000' ||
                          err.code === 'ETIMEDOUT' ||
                          err.code === 'ECONNREFUSED';
        return res.status(500).json({
            error: isDbError
                ? 'Database unreachable: please configure a valid cloud DATABASE_URL in your Vercel Environment Variables.'
                : (err.message || 'Login failed')
        });
    }
}
export async function me(req, res) {
    if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
    }

    const cacheKey = `auth:me:${req.user.id}:${req.studioId || 'default'}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    let studioUsers = req.authMemberships;
    let userObj = req.user;

    if (!studioUsers || (userObj.systemRole !== 'saas_admin' && studioUsers.length === 0)) {
        const user = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: {
                id: true,
                name: true,
                email: true,
                systemRole: true,
                status: true,
                studioUsers: {
                    where: { status: 'active' },
                    include: {
                        studio: {
                            include: {
                                studioSettings: true,
                            },
                        },
                    },
                },
            },
        });
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        userObj = user;
        studioUsers = user.studioUsers;
    }

    const studios = (studioUsers || []).map((su) => {
        const customSettings = {};
        for (const s of su.studio.studioSettings || []) {
            try {
                customSettings[s.settingKey] = JSON.parse(s.settingValueJson);
            } catch {
                customSettings[s.settingKey] = s.settingValueJson;
            }
        }
        return {
            studioId: su.studioId,
            studioName: su.studio.name,
            studioSlug: su.studio.slug,
            businessType: su.studio.businessType || 'studio',
            logoUrl: su.studio.logoUrl || customSettings?.logoUrl || null,
            upiId: su.studio.upiId || customSettings?.upiId || null,
            upiPayeeName: su.studio.upiPayeeName || customSettings?.upiPayeeName || su.studio.name,
            role: su.role,
            timezone: su.studio.timezone,
            gstNumber: su.studio.gstNumber || customSettings?.gstNumber || null,
            address: su.studio.address || null,
            city: su.studio.city || null,
            phone: su.studio.phone || null,
            email: su.studio.email || null,
            customSettings,
        };
    });
    const activeStudio = studios.find((s) => s.studioId === req.studioId) || studios[0] || null;

    let subscriptionInfo = null;
    if (activeStudio?.studioId) {
        const { getStudioSubscriptionWithStatus } = await import('../services/subscription.service.js');
        subscriptionInfo = await getStudioSubscriptionWithStatus(activeStudio.studioId);
    }

    const responseData = {
        user: {
            id: userObj.id,
            name: userObj.name,
            email: userObj.email,
            systemRole: userObj.systemRole,
        },
        studios,
        activeStudio,
        activeRole: req.studioRole || (userObj.systemRole === 'saas_admin' ? 'saas_admin' : (activeStudio ? activeStudio.role : 'none')),
        subscription: subscriptionInfo,
    };

    appCache.set(cacheKey, responseData, 600);
    return res.json(responseData);
}
export async function registerStudio(req, res) {
    try {
        const data = registerStudioSchema.parse(req.body);

    // Verify platform public registration is enabled
    const { getPlatformSettings } = await import('../services/subscription.service.js');
    const platformSettings = await getPlatformSettings();
    if (platformSettings.publicRegistrationEnabled === false) {
        return res.status(403).json({
            error: 'Public registration is currently disabled by the platform administrator. Please contact sales/support.',
            code: 'PUBLIC_REGISTRATION_DISABLED',
        });
    }

    // Check if email or slug already taken
    const existingUser = await prisma.user.findUnique({ where: { email: data.ownerEmail } });
    if (existingUser) {
        return res.status(400).json({ error: 'An account with this owner email already exists.' });
    }
    const existingStudio = await prisma.studio.findUnique({ where: { slug: data.studioSlug } });
    if (existingStudio) {
        return res.status(400).json({ error: 'Studio URL slug is already taken. Please choose another.' });
    }

    // Select plan or default to starter plan
    let plan = null;
    if (data.planId && data.planId.trim() !== '') {
        plan = await prisma.subscriptionPlan.findUnique({ where: { id: data.planId } });
    }
    if (!plan) {
        plan = await prisma.subscriptionPlan.findFirst({
            where: { isActive: true, isArchived: false },
            orderBy: { sortOrder: 'asc' },
        });
    }
    if (!plan) {
        return res.status(400).json({ error: 'No active subscription plan available.' });
    }

    const trialDays = plan.trialDays || platformSettings.defaultTrialDays || 14;
    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
    const graceEndsAt = new Date(trialEndsAt.getTime() + (platformSettings.gracePeriodDays || 7) * 24 * 60 * 60 * 1000);

    const passwordHash = await bcrypt.hash(data.password, 10);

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
                businessType: data.businessType || 'studio',
                status: 'active',
            },
        });

        // Always enforce systemRole = 'user' (never allow public registration to set saas_admin)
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

        // Create initial trial subscription
        const subscription = await tx.subscription.create({
            data: {
                studioId: studio.id,
                planId: plan.id,
                status: 'trialing',
                startsAt: now,
                endsAt: trialEndsAt,
                trialEndsAt,
                nextRenewalDate: trialEndsAt,
                gracePeriodEndsAt: graceEndsAt,
                priceSnapshot: plan.price,
                currency: plan.currency,
                billingInterval: data.billingInterval || plan.billingInterval,
                autoRenew: true,
                notes: `Trial registration via public onboarding. Plan: ${plan.name}`,
            },
        });

        // Create pending first invoice
        const invoiceNumber = `SUB-INV-${Date.now().toString().slice(-6)}`;
        await tx.subscriptionInvoice.create({
            data: {
                subscriptionId: subscription.id,
                studioId: studio.id,
                planId: plan.id,
                invoiceNumber,
                amount: plan.price,
                currency: plan.currency,
                status: 'pending',
                dueDate: trialEndsAt,
                notes: `Subscription invoice for ${plan.name} (${data.billingInterval}) due upon trial completion`,
            },
        });

        // Create audit record
        await tx.subscriptionEvent.create({
            data: {
                studioId: studio.id,
                subscriptionId: subscription.id,
                actorUserId: user.id,
                eventType: 'CREATED',
                reason: `Studio registered with ${trialDays}-day free trial on ${plan.name}`,
                afterJson: JSON.stringify({ plan: plan.name, trialDays, trialEndsAt }),
            },
        });

        // Create default reminder rules & default expense categories
        await ensureDefaultCategories(studio.id, tx);
        await tx.reminderRule.createMany({
            data: [
                {
                    studioId: studio.id,
                    name: 'Upcoming Due Date Reminder (3 Days Prior)',
                    triggerType: 'before_due',
                    offsetDays: 3,
                    channel: 'email',
                    templateSubject: 'Upcoming Payment Reminder: Invoice #{invoiceNumber} for {projectName}',
                    templateBody: 'Dear {clientName},\n\nThis is a friendly reminder from {studioName} that your upcoming invoice #{invoiceNumber} for {projectName} is due on {dueDate}.\n\nTotal Amount: {totalAmount}\nOutstanding Balance: {outstandingBalance}\n\nWarm regards,\n{studioName}',
                    enabled: true,
                    maxAttempts: 2,
                },
                {
                    studioId: studio.id,
                    name: 'Due Date Notification (Day of Due Date)',
                    triggerType: 'on_due',
                    offsetDays: 0,
                    channel: 'email',
                    templateSubject: 'Invoice Due Today: #{invoiceNumber} — {studioName}',
                    templateBody: 'Dear {clientName},\n\nWe would like to remind you that your invoice #{invoiceNumber} for {projectName} is due today ({dueDate}).\n\nOutstanding Balance: {outstandingBalance}\n\nWarm regards,\n{studioName}',
                    enabled: true,
                    maxAttempts: 2,
                },
                {
                    studioId: studio.id,
                    name: 'Overdue Balance Follow-up (3 Days Past Due)',
                    triggerType: 'after_due',
                    offsetDays: 3,
                    channel: 'email',
                    templateSubject: 'Overdue Notice: Payment Pending for Invoice #{invoiceNumber}',
                    templateBody: 'Dear {clientName},\n\nOur accounts records indicate that invoice #{invoiceNumber} was due on {dueDate} and currently has an outstanding balance of {outstandingBalance}.\n\nThank you,\n{studioName}',
                    enabled: true,
                    maxAttempts: 3,
                },
            ],
        });

        return { studio, user, subscription, plan };
    }, {
        maxWait: 15000,
        timeout: 30000,
    });

    await logAudit({
        studioId: result.studio.id,
        actorUserId: result.user.id,
        action: 'STUDIO_REGISTERED',
        entityType: 'Studio',
        entityId: result.studio.id,
        after: { name: result.studio.name, email: result.studio.email, plan: result.plan.name },
    }).catch((err) => console.error('Audit log error:', err));

    const accessToken = jwt.sign(
        { userId: result.user.id, email: result.user.email, systemRole: result.user.systemRole },
        config.jwt.secret,
        { expiresIn: config.jwt.expiresIn || '15d' }
    );

    return res.status(201).json({
        message: 'Studio registered successfully with free trial',
        studio: result.studio,
        user: {
            id: result.user.id,
            name: result.user.name,
            email: result.user.email,
        },
        subscription: result.subscription,
        plan: result.plan,
        accessToken,
    });
    } catch (err) {
        console.error('Registration error:', err);
        if (err.name === 'ZodError') {
            return res.status(400).json({
                error: err.errors?.[0]?.message || 'Validation failed',
                details: err.errors,
            });
        }
        if (err.code === 'P2002') {
            const target = err.meta?.target || 'field';
            return res.status(400).json({
                error: `A record with this ${target} already exists. Please choose a different one.`,
            });
        }
        return res.status(500).json({
            error: err.message || 'Registration failed. Please try again.',
        });
    }
}

export async function ping(req, res) {
    try {
        await prisma.$queryRaw`SELECT 1`;
        return res.json({ status: 'ok', warm: true });
    } catch {
        try {
            await prisma.$connect();
        } catch {}
        return res.json({ status: 'ok', warm: false });
    }
}
