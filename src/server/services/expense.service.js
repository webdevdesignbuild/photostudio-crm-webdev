import { prisma } from '../prisma.js';
import {
    toPaise,
    fromPaise,
    calculateProfitMargin,
} from './money.service.js';
import { buildUpiUri } from './upi.service.js';

export const DEFAULT_EXPENSE_CATEGORIES = [
    { name: 'Photography', color: '#4f46e5' },
    { name: 'Videography', color: '#7c3aed' },
    { name: 'Reel Editing', color: '#ec4899' },
    { name: 'Photo Editing', color: '#06b6d4' },
    { name: 'Album Printing', color: '#f59e0b' },
    { name: 'Equipment Rental', color: '#0284c7' },
    { name: 'Travelling', color: '#10b981' },
    { name: 'Food & Snacks', color: '#f97316' },
    { name: 'Accommodation', color: '#8b5cf6' },
    { name: 'Staff Payments', color: '#14b8a6' },
    { name: 'Other Expenses', color: '#64748b' },
];

export const DEFAULT_VISIBILITY_SETTINGS = {
    showExpenseBreakdown: true,
    showTotalAmount: true,
    showClientPaymentDetails: true,
    showPhotographerContact: true,
    showPaymentQr: false,
};

/**
 * Ensures all 11 predefined expense categories exist for a studio/freelancer tenant.
 */
export async function ensureDefaultCategories(studioId, db = prisma) {
    if (!studioId) return [];
    const existing = await db.expenseCategory.findMany({
        where: { studioId },
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });

    const existingNames = new Set(existing.map((c) => c.name.toLowerCase()));
    const missing = DEFAULT_EXPENSE_CATEGORIES.filter(
        (cat) => !existingNames.has(cat.name.toLowerCase())
    );

    if (missing.length > 0) {
        await db.expenseCategory.createMany({
            data: missing.map((cat) => ({
                studioId,
                name: cat.name,
                color: cat.color,
                isDefault: true,
            })),
            skipDuplicates: true,
        });
        return db.expenseCategory.findMany({
            where: { studioId },
            orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        });
    }

    return existing;
}

/**
 * Computes decimal-safe financial summary for a project/event:
 * - Total Client Revenue (invoiced total if non-draft invoices exist, otherwise quoted package amount)
 * - Payment Received & Payment Pending
 * - Total Expenses & Category Breakdown
 * - Net Profit & Profit Margin %
 */
export function computeProjectFinancialSummary({
    project,
    expenses = [],
    invoices = [],
    payments = [],
    paymentRequests = [],
}) {
    const activeInvoices = (invoices || []).filter(
        (inv) => inv.status !== 'cancelled' && inv.status !== 'draft'
    );

    const quotedPaise = toPaise(project?.quotedAmount || 0);
    const totalInvoicedPaise = activeInvoices.reduce((sum, inv) => sum + toPaise(inv.totalAmount), 0);

    // Confirmed payments: use project-level clientPayments (covers both invoice-linked and direct payments)
    const confirmedPayments = (payments || []).filter((p) => p.status === 'confirmed');
    const paymentReceivedPaise = confirmedPayments.reduce((sum, p) => sum + toPaise(p.amount), 0);

    // Contracted client revenue: prefer invoiced total if invoices exist, else quotedAmount, else received
    const totalRevenuePaise = totalInvoicedPaise > 0
        ? totalInvoicedPaise
        : (quotedPaise > 0 ? quotedPaise : paymentReceivedPaise);

    const paymentPendingPaise = Math.max(0, totalRevenuePaise - paymentReceivedPaise);

    // Expense totals & category aggregation
    let totalExpensesPaise = 0;
    const categoryMap = new Map();

    for (const exp of expenses || []) {
        const amtPaise = toPaise(exp.amount);
        totalExpensesPaise += amtPaise;

        const catId = exp.categoryId || exp.category?.id || 'uncategorized';
        const catName = exp.category?.name || exp.categoryName || 'Other Expenses';
        const catColor = exp.category?.color || '#6366f1';

        if (!categoryMap.has(catId)) {
            categoryMap.set(catId, {
                categoryId: catId,
                categoryName: catName,
                color: catColor,
                totalPaise: 0,
                count: 0,
            });
        }
        const entry = categoryMap.get(catId);
        entry.totalPaise += amtPaise;
        entry.count += 1;
    }

    const categoryBreakdown = Array.from(categoryMap.values())
        .map((c) => ({
            categoryId: c.categoryId,
            categoryName: c.categoryName,
            color: c.color,
            amount: fromPaise(c.totalPaise),
            count: c.count,
            percentage: totalExpensesPaise > 0
                ? Number(((c.totalPaise / totalExpensesPaise) * 100).toFixed(1))
                : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

    const netProfitPaise = totalRevenuePaise - totalExpensesPaise;
    const totalRevenue = fromPaise(totalRevenuePaise);
    const totalExpenses = fromPaise(totalExpensesPaise);
    const netProfit = fromPaise(netProfitPaise);
    const profitMargin = calculateProfitMargin(totalRevenue, totalExpenses);

    let paymentStatus = 'unpaid';
    if (totalRevenuePaise > 0 && paymentPendingPaise === 0) {
        paymentStatus = 'paid';
    } else if (paymentReceivedPaise > 0 && paymentPendingPaise > 0) {
        paymentStatus = 'partially_paid';
    } else if (totalRevenuePaise === 0 && paymentReceivedPaise > 0) {
        paymentStatus = 'paid';
    }

    return {
        projectId: project?.id,
        projectName: project?.name,
        projectCode: project?.projectCode,
        packageAmount: fromPaise(quotedPaise),
        totalInvoiced: fromPaise(totalInvoicedPaise),
        totalRevenue,
        paymentReceived: fromPaise(paymentReceivedPaise),
        paymentPending: fromPaise(paymentPendingPaise),
        paymentStatus,
        totalExpenses,
        netProfit,
        profitMargin,
        expenseCount: (expenses || []).length,
        categoryBreakdown,
        paymentRequestsCount: (paymentRequests || []).length,
    };
}

export function parseVisibilitySettings(raw) {
    if (!raw) return { ...DEFAULT_VISIBILITY_SETTINGS };
    if (typeof raw === 'object') {
        return { ...DEFAULT_VISIBILITY_SETTINGS, ...raw };
    }
    try {
        return { ...DEFAULT_VISIBILITY_SETTINGS, ...JSON.parse(raw) };
    } catch {
        return { ...DEFAULT_VISIBILITY_SETTINGS };
    }
}

/**
 * Strictly sanitizes a shared expense statement payload for public viewing.
 * NEVER exposes internal notes, private receipts, paidBy, or internal profit/margin calculations.
 */
export function sanitizePublicExpenseShare({
    share,
    studio,
    project,
    expenses = [],
    summary,
    activePaymentRequest = null,
}) {
    const visibility = parseVisibilitySettings(share?.visibilitySettings);
    const primaryEvent = project?.projectEvents?.[0] || null;

    const payload = {
        shareToken: share.shareToken,
        expiresAt: share.expiresAt || null,
        createdAt: share.createdAt,
        visibility,
        business: {
            name: studio?.name || 'Photography Studio',
            businessType: studio?.businessType || 'studio',
            logoUrl: studio?.logoUrl || null,
            city: studio?.city || null,
            ...(visibility.showPhotographerContact
                ? {
                      phone: studio?.phone || null,
                      email: studio?.email || null,
                      address: studio?.address || null,
                  }
                : {}),
        },
        event: {
            id: project?.id,
            name: project?.name,
            projectCode: project?.projectCode,
            projectType: project?.projectType,
            eventDate: primaryEvent?.eventDate || project?.bookingDate || project?.createdAt,
            venueName: primaryEvent?.venueName || null,
            clientName: visibility.showClientPaymentDetails ? (project?.client?.name || null) : null,
        },
    };

    if (visibility.showExpenseBreakdown) {
        payload.expenses = (expenses || []).map((exp) => ({
            id: exp.id,
            title: exp.title,
            description: exp.description || null,
            categoryName: exp.category?.name || 'Other Expenses',
            categoryColor: exp.category?.color || '#6366f1',
            amount: fromPaise(toPaise(exp.amount)),
            expenseDate: exp.expenseDate,
            eventType: exp.event?.eventType || null,
        }));
        payload.categoryBreakdown = summary.categoryBreakdown;
    }

    if (visibility.showTotalAmount) {
        payload.totalExpenses = summary.totalExpenses;
        payload.expenseCount = summary.expenseCount;
    }

    if (visibility.showClientPaymentDetails) {
        payload.paymentSummary = {
            packageAmount: summary.packageAmount,
            totalAmount: summary.totalRevenue,
            amountReceived: summary.paymentReceived,
            pendingAmount: summary.paymentPending,
            paymentStatus: summary.paymentStatus,
        };
    }

    if (visibility.showPaymentQr && activePaymentRequest && activePaymentRequest.paymentStatus === 'pending') {
        payload.paymentQr = {
            paymentRequestId: activePaymentRequest.id,
            amount: fromPaise(toPaise(activePaymentRequest.amount)),
            currency: activePaymentRequest.currency || 'INR',
            payeeName: activePaymentRequest.payeeName,
            upiId: activePaymentRequest.upiId,
            description: activePaymentRequest.description || `${project?.name || 'Event'} Payment`,
            upiUri: buildUpiUri({
                upiId: activePaymentRequest.upiId,
                payeeName: activePaymentRequest.payeeName,
                amount: fromPaise(toPaise(activePaymentRequest.amount)),
                description: activePaymentRequest.description || `${project?.name || 'Event'} Payment`,
            }),
            paymentStatus: activePaymentRequest.paymentStatus,
        };
    }

    return payload;
}
