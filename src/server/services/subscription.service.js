import { prisma } from '../prisma.js';
import { Prisma } from '@prisma/client';
import { appCache } from '../utils/cache.js';

/**
 * Evaluates the effective status of a subscription based on timestamps and grace periods
 */
export async function getStudioSubscriptionWithStatus(studioId) {
    return appCache.getOrSet(`studio:sub:${studioId}`, async () => {
        const studio = await prisma.studio.findUnique({
        where: { id: studioId },
        include: {
            subscriptions: {
                orderBy: { createdAt: 'desc' },
                take: 1,
                include: {
                    plan: true,
                },
            },
        },
    });

    if (!studio) return null;

    const subscription = studio.subscriptions[0];
    if (!subscription) {
        return {
            studio,
            subscription: null,
            effectiveStatus: 'none',
            isLocked: true,
            daysRemaining: 0,
        };
    }

    const now = new Date();
    let effectiveStatus = subscription.status;

    // Check if studio or subscription is suspended
    if (studio.status === 'suspended' || subscription.status === 'suspended') {
        effectiveStatus = 'suspended';
    } else if (subscription.status === 'cancelled') {
        effectiveStatus = 'cancelled';
    } else if (subscription.trialEndsAt && now < new Date(subscription.trialEndsAt)) {
        effectiveStatus = 'trialing';
    } else if (subscription.endsAt) {
        const endsAt = new Date(subscription.endsAt);
        const graceEndsAt = subscription.gracePeriodEndsAt ? new Date(subscription.gracePeriodEndsAt) : null;

        if (now <= endsAt) {
            effectiveStatus = 'active';
        } else if (graceEndsAt && now <= graceEndsAt) {
            effectiveStatus = 'past_due'; // In grace period
        } else {
            effectiveStatus = 'expired';
        }
    }

    const targetDate = subscription.endsAt || subscription.trialEndsAt;
    const diffMs = targetDate ? new Date(targetDate).getTime() - now.getTime() : 0;
    const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    const isLocked = effectiveStatus === 'suspended' || effectiveStatus === 'expired';

    return {
        studio: {
            id: studio.id,
            name: studio.name,
            slug: studio.slug,
            email: studio.email,
            phone: studio.phone,
            status: studio.status,
            city: studio.city,
            timezone: studio.timezone,
        },
        subscription,
        plan: subscription.plan,
        effectiveStatus,
        isLocked,
        isGracePeriod: effectiveStatus === 'past_due',
        daysRemaining,
    };
    }, 600);
}

/**
 * Record an audit log for subscription events (requires mandatory reason)
 */
export async function recordSubscriptionEvent({
    studioId,
    subscriptionId,
    actorUserId,
    eventType,
    reason,
    before = null,
    after = null,
}) {
    if (!reason || !reason.trim()) {
        throw new Error('A mandatory reason is required for subscription audit compliance.');
    }

    return prisma.subscriptionEvent.create({
        data: {
            studioId,
            subscriptionId,
            actorUserId: actorUserId || null,
            eventType,
            reason: reason.trim(),
            beforeJson: before ? JSON.stringify(before) : null,
            afterJson: after ? JSON.stringify(after) : null,
        },
    });
}

/**
 * Check resource usage against plan quotas
 */
export async function checkQuota({ studioId, entityType }) {
    const subData = await getStudioSubscriptionWithStatus(studioId);
    if (!subData || !subData.plan) {
        return { allowed: true, current: 0, max: 9999, planName: 'Default' };
    }

    const plan = subData.plan;

    if (entityType === 'staff') {
        const count = await prisma.staffProfile.count({
            where: { studioId, status: 'active' },
        });
        const isUnlimited = plan.maxStaff >= 999 || plan.maxStaff <= 0;
        return {
            allowed: isUnlimited || count < plan.maxStaff,
            current: count,
            max: isUnlimited ? 99999 : plan.maxStaff,
            planName: plan.name,
        };
    }

    if (entityType === 'projects') {
        const count = await prisma.project.count({
            where: { studioId },
        });
        const isUnlimited = plan.maxProjects >= 9999 || plan.maxProjects <= 0;
        return {
            allowed: isUnlimited || count < plan.maxProjects,
            current: count,
            max: isUnlimited ? 99999 : plan.maxProjects,
            planName: plan.name,
        };
    }

    if (entityType === 'links') {
        const count = await prisma.projectLink.count({
            where: { studioId },
        });
        const isUnlimited = plan.maxStorageLinks >= 9999 || plan.maxStorageLinks <= 0;
        return {
            allowed: isUnlimited || count < plan.maxStorageLinks,
            current: count,
            max: isUnlimited ? 99999 : plan.maxStorageLinks,
            planName: plan.name,
        };
    }

    return { allowed: true, current: 0, max: 9999, planName: plan.name };
}

/**
 * Extend or modify subscription dates with mandatory audit reason
 */
export async function extendSubscription({
    studioId,
    newEndsAt,
    actorUserId,
    reason,
    complimentaryDays = 0,
}) {
    if (!reason || !reason.trim()) {
        throw new Error('A mandatory reason must be provided when modifying subscription dates.');
    }

    const current = await getStudioSubscriptionWithStatus(studioId);
    if (!current || !current.subscription) {
        throw new Error('Studio has no active subscription to extend.');
    }

    const sub = current.subscription;
    const oldEndsAt = sub.endsAt;

    let targetDate = new Date(newEndsAt);
    if (complimentaryDays > 0) {
        const base = sub.endsAt && new Date(sub.endsAt) > new Date() ? new Date(sub.endsAt) : new Date();
        targetDate = new Date(base.getTime() + complimentaryDays * 24 * 60 * 60 * 1000);
    }

    // Set grace period to 7 days after target date
    const gracePeriodDays = 7;
    const graceEndsAt = new Date(targetDate.getTime() + gracePeriodDays * 24 * 60 * 60 * 1000);

    const updated = await prisma.$transaction(async (tx) => {
        const s = await tx.subscription.update({
            where: { id: sub.id },
            data: {
                endsAt: targetDate,
                gracePeriodEndsAt: graceEndsAt,
                nextRenewalDate: targetDate,
                status: 'active',
            },
            include: { plan: true },
        });

        // Also ensure studio status is active
        await tx.studio.update({
            where: { id: studioId },
            data: { status: 'active' },
        });

        await tx.subscriptionEvent.create({
            data: {
                studioId,
                subscriptionId: sub.id,
                actorUserId: actorUserId || null,
                eventType: 'EXTENDED',
                reason: reason.trim(),
                beforeJson: JSON.stringify({ endsAt: oldEndsAt, status: sub.status }),
                afterJson: JSON.stringify({ endsAt: targetDate, status: 'active', complimentaryDays }),
            },
        });

        return s;
    }, {
        maxWait: 15000,
        timeout: 30000,
    });

    return updated;
}

/**
 * Change a studio's subscription plan (supporting price snapshot preservation)
 */
export async function changeSubscriptionPlan({
    studioId,
    newPlanId,
    actorUserId,
    reason,
    keepAgreedPrice = true,
}) {
    if (!reason || !reason.trim()) {
        throw new Error('A mandatory reason is required to change subscription plan.');
    }

    const current = await getStudioSubscriptionWithStatus(studioId);
    if (!current || !current.subscription) {
        throw new Error('Studio has no active subscription.');
    }

    const newPlan = await prisma.subscriptionPlan.findUnique({
        where: { id: newPlanId },
    });
    if (!newPlan) {
        throw new Error('Selected subscription plan not found.');
    }

    const sub = current.subscription;
    const priceToSnapshot = keepAgreedPrice ? sub.priceSnapshot : newPlan.price;

    const updated = await prisma.$transaction(async (tx) => {
        const updatedSub = await tx.subscription.update({
            where: { id: sub.id },
            data: {
                planId: newPlan.id,
                billingInterval: newPlan.billingInterval,
                priceSnapshot: priceToSnapshot,
                currency: newPlan.currency,
            },
            include: { plan: true },
        });

        await tx.subscriptionEvent.create({
            data: {
                studioId,
                subscriptionId: sub.id,
                actorUserId: actorUserId || null,
                eventType: 'PLAN_CHANGED',
                reason: reason.trim(),
                beforeJson: JSON.stringify({ planId: sub.planId, planName: current.plan?.name }),
                afterJson: JSON.stringify({ planId: newPlan.id, planName: newPlan.name, price: priceToSnapshot }),
            },
        });

        return updatedSub;
    }, {
        maxWait: 15000,
        timeout: 30000,
    });

    return updated;
}

/**
 * Record a manual subscription payment (bank transfer, UPI, cash)
 */
export async function recordManualPayment({
    studioId,
    subscriptionId,
    amount,
    paymentMethod = 'upi',
    reference,
    notes = '',
    recordedByUserId = null,
    autoVerify = false,
}) {
    const sub = await prisma.subscription.findUnique({
        where: { id: subscriptionId },
        include: { plan: true },
    });
    if (!sub) throw new Error('Subscription not found');

    const paymentAmount = new Prisma.Decimal(amount || sub.priceSnapshot || sub.plan.price);
    const invoiceNumber = `SUB-INV-${Date.now().toString().slice(-6)}`;

    const result = await prisma.$transaction(async (tx) => {
        // Create an invoice
        const invoice = await tx.subscriptionInvoice.create({
            data: {
                subscriptionId: sub.id,
                studioId,
                planId: sub.planId,
                invoiceNumber,
                amount: paymentAmount,
                currency: sub.currency,
                status: autoVerify ? 'paid' : 'pending',
                dueDate: new Date(),
                paidAt: autoVerify ? new Date() : null,
                notes: notes || `Subscription payment via ${paymentMethod}`,
            },
        });

        // Create the payment record
        const payment = await tx.subscriptionPayment.create({
            data: {
                subscriptionId: sub.id,
                subscriptionInvoiceId: invoice.id,
                studioId,
                amount: paymentAmount,
                currency: sub.currency,
                provider: 'manual',
                paymentMethod,
                providerReference: reference || `REF-${Date.now()}`,
                status: autoVerify ? 'verified' : 'pending',
                paymentDate: new Date(),
                paidAt: autoVerify ? new Date() : new Date(),
                recordedByUserId: recordedByUserId || null,
                verifiedByUserId: autoVerify ? recordedByUserId : null,
                verifiedAt: autoVerify ? new Date() : null,
                notes,
            },
        });

        // If auto-verified, extend the subscription
        if (autoVerify) {
            const currentEnds = sub.endsAt && new Date(sub.endsAt) > new Date() ? new Date(sub.endsAt) : new Date();
            const durationDays = sub.billingInterval === 'monthly' ? 30 : 365;
            const newEndsAt = new Date(currentEnds.getTime() + durationDays * 24 * 60 * 60 * 1000);
            const graceEndsAt = new Date(newEndsAt.getTime() + 7 * 24 * 60 * 60 * 1000);

            await tx.subscription.update({
                where: { id: sub.id },
                data: {
                    endsAt: newEndsAt,
                    gracePeriodEndsAt: graceEndsAt,
                    nextRenewalDate: newEndsAt,
                    status: 'active',
                },
            });

            await tx.studio.update({
                where: { id: studioId },
                data: { status: 'active' },
            });
        }

        await tx.subscriptionEvent.create({
            data: {
                studioId,
                subscriptionId: sub.id,
                actorUserId: recordedByUserId || null,
                eventType: autoVerify ? 'PAYMENT_VERIFIED' : 'PAYMENT_RECORDED',
                reason: autoVerify
                    ? `Admin recorded & verified payment of ₹${paymentAmount} via ${paymentMethod}`
                    : `Studio submitted payment of ₹${paymentAmount} via ${paymentMethod} (Ref: ${reference})`,
                afterJson: JSON.stringify({ paymentId: payment.id, amount: paymentAmount, method: paymentMethod, reference }),
            },
        });

        return { invoice, payment };
    }, {
        maxWait: 15000,
        timeout: 30000,
    });

    return result;
}

/**
 * Super Admin verification or rejection of a pending subscription payment
 */
export async function verifySubscriptionPayment({
    paymentId,
    verifiedByUserId,
    approved,
    rejectionReason = '',
}) {
    const payment = await prisma.subscriptionPayment.findUnique({
        where: { id: paymentId },
        include: {
            subscription: { include: { plan: true } },
            subscriptionInvoice: true,
        },
    });

    if (!payment) throw new Error('Payment record not found');
    if (payment.status === 'verified') throw new Error('Payment has already been verified.');

    const sub = payment.subscription;

    if (!approved) {
        if (!rejectionReason || !rejectionReason.trim()) {
            throw new Error('A rejection reason is required to reject a payment.');
        }

        const updated = await prisma.$transaction(async (tx) => {
            const p = await tx.subscriptionPayment.update({
                where: { id: payment.id },
                data: {
                    status: 'rejected',
                    reversalReason: rejectionReason.trim(),
                    verifiedByUserId,
                    verifiedAt: new Date(),
                },
            });

            if (payment.subscriptionInvoiceId) {
                await tx.subscriptionInvoice.update({
                    where: { id: payment.subscriptionInvoiceId },
                    data: { status: 'void' },
                });
            }

            await tx.subscriptionEvent.create({
                data: {
                    studioId: payment.studioId,
                    subscriptionId: sub.id,
                    actorUserId: verifiedByUserId,
                    eventType: 'PAYMENT_REJECTED',
                    reason: `Payment of ₹${payment.amount} rejected: ${rejectionReason.trim()}`,
                    beforeJson: JSON.stringify({ status: 'pending' }),
                    afterJson: JSON.stringify({ status: 'rejected', reason: rejectionReason }),
                },
            });

            return p;
        }, {
            maxWait: 15000,
            timeout: 30000,
        });

        return updated;
    }

    // Approved: extend subscription and mark paid
    const updated = await prisma.$transaction(async (tx) => {
        const p = await tx.subscriptionPayment.update({
            where: { id: payment.id },
            data: {
                status: 'verified',
                verifiedByUserId,
                verifiedAt: new Date(),
            },
        });

        if (payment.subscriptionInvoiceId) {
            await tx.subscriptionInvoice.update({
                where: { id: payment.subscriptionInvoiceId },
                data: {
                    status: 'paid',
                    paidAt: new Date(),
                },
            });
        }

        // Renew subscription
        const currentEnds = sub.endsAt && new Date(sub.endsAt) > new Date() ? new Date(sub.endsAt) : new Date();
        const durationDays = sub.billingInterval === 'monthly' ? 30 : 365;
        const newEndsAt = new Date(currentEnds.getTime() + durationDays * 24 * 60 * 60 * 1000);
        const graceEndsAt = new Date(newEndsAt.getTime() + 7 * 24 * 60 * 60 * 1000);

        await tx.subscription.update({
            where: { id: sub.id },
            data: {
                endsAt: newEndsAt,
                gracePeriodEndsAt: graceEndsAt,
                nextRenewalDate: newEndsAt,
                status: 'active',
            },
        });

        await tx.studio.update({
            where: { id: payment.studioId },
            data: { status: 'active' },
        });

        await tx.subscriptionEvent.create({
            data: {
                studioId: payment.studioId,
                subscriptionId: sub.id,
                actorUserId: verifiedByUserId,
                eventType: 'PAYMENT_VERIFIED',
                reason: `Payment of ₹${payment.amount} verified by platform admin. Subscription renewed through ${newEndsAt.toLocaleDateString('en-IN')}`,
                afterJson: JSON.stringify({ newEndsAt, paymentId: p.id }),
            },
        });

        return p;
    }, {
        maxWait: 15000,
        timeout: 30000,
    });

    appCache.invalidate(`studio:sub:${payment.studioId}`);
    appCache.invalidate('saas:overview');

    return updated;
}

/**
 * Fetch platform settings key-value map
 */
export async function getPlatformSettings() {
    return appCache.getOrSet('platform:settings', async () => {
        const settings = await prisma.platformSetting.findMany();
        const map = {
            publicRegistrationEnabled: true,
            defaultTrialDays: 14,
            gracePeriodDays: 7,
            defaultCurrency: 'INR',
            paymentInstructions: {
                upiId: 'photostudio@icici',
                bankName: 'HDFC Bank Ltd',
                accountNumber: '50200088991122',
                ifsc: 'HDFC0000123',
                accountHolder: 'PhotoStudio OS Technologies Pvt Ltd',
            },
            supportEmail: 'support@photostudio.io',
        };

        for (const s of settings) {
            try {
                map[s.settingKey] = JSON.parse(s.settingValueJson);
            } catch {
                map[s.settingKey] = s.settingValueJson;
            }
        }

        return map;
    }, 60);
}
