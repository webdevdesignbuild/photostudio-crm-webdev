import { prisma } from '../prisma.js';
import { appCache } from '../utils/cache.js';
import { startOfDay, endOfDay, startOfMonth, endOfMonth, subMonths, addDays, isPast, format } from 'date-fns';
import { toPaise, fromPaise } from '../services/money.service.js';
export async function getDashboardMetrics(req, res) {
    const studioId = req.studioId;
    const cacheKey = `dashboard:${studioId}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    const today = startOfDay(new Date());
    const next30Days = endOfDay(addDays(today, 30));
    // 1. Projects and Invoices
    const [projects, invoices, upcomingEvents, unassignedEvents, pendingEditing, assets, staffMembers] = await Promise.all([
        prisma.project.findMany({
            where: { studioId },
            select: { id: true, quotedAmount: true, status: true },
        }),
        prisma.invoice.findMany({
            where: { studioId, status: { notIn: ['cancelled', 'draft'] } },
            include: {
                clientPayments: { where: { status: 'confirmed' } },
                project: { select: { name: true, client: { select: { name: true } } } },
            },
        }),
        prisma.projectEvent.findMany({
            where: {
                studioId,
                eventDate: { gte: today, lte: next30Days },
                status: { notIn: ['cancelled'] },
            },
            select: {
                id: true,
                projectId: true,
                eventType: true,
                eventDate: true,
                startTime: true,
                endTime: true,
                venueName: true,
                venueAddress: true,
                status: true,
                project: {
                    select: {
                        name: true,
                        client: { select: { name: true } },
                    },
                },
                projectTeam: {
                    select: {
                        id: true,
                        role: true,
                        staffProfile: { select: { name: true } },
                    },
                },
                assetAllocations: {
                    select: { id: true },
                },
            },
            orderBy: { eventDate: 'asc' },
            take: 10,
        }),
        // Shoots needing staff or equipment assignment
        prisma.projectEvent.findMany({
            where: {
                studioId,
                eventDate: { gte: today },
                status: { in: ['scheduled'] },
                OR: [
                    { projectTeam: { none: {} } },
                    { assetAllocations: { none: {} } },
                ],
            },
            select: {
                id: true,
                projectId: true,
                eventType: true,
                eventDate: true,
                venueName: true,
                status: true,
                project: { select: { name: true, client: { select: { name: true } } } },
                projectTeam: { select: { id: true } },
                assetAllocations: { select: { id: true } },
            },
            take: 10,
        }),
        // Projects awaiting editing or final delivery
        prisma.project.findMany({
            where: {
                studioId,
                status: { in: ['in_progress', 'editing', 'selection_pending'] },
            },
            select: {
                id: true,
                name: true,
                status: true,
                client: { select: { name: true } },
                projectEvents: {
                    select: {
                        id: true,
                        projectLinks: { select: { id: true } },
                    },
                },
            },
            take: 10,
        }),
        prisma.asset.findMany({
            where: { studioId },
            select: { id: true, status: true, category: true },
        }),
        prisma.staffProfile.findMany({
            where: { studioId, status: 'active' },
            select: {
                id: true,
                name: true,
                skills: true,
                projectTeam: {
                    where: {
                        projectEvent: {
                            eventDate: { gte: today, lte: next30Days },
                        },
                    },
                    select: { id: true },
                },
            },
        }),
    ]);
    // Aggregate financial metrics
    let totalBilled = 0;
    let totalCollected = 0;
    let totalOverdue = 0;
    const overdueInvoicesList = [];
    for (const inv of invoices) {
        const total = Number(inv.totalAmount);
        const paid = inv.clientPayments.reduce((sum, p) => sum + Number(p.amount), 0);
        const outstanding = Math.max(0, total - paid);
        totalBilled += total;
        totalCollected += paid;
        if (outstanding > 0 && isPast(startOfDay(new Date(inv.dueDate)))) {
            totalOverdue += outstanding;
            overdueInvoicesList.push({
                id: inv.id,
                invoiceNumber: inv.invoiceNumber,
                projectName: inv.project.name,
                clientName: inv.project.client.name,
                dueDate: inv.dueDate,
                totalAmount: total,
                paidAmount: paid,
                outstandingAmount: outstanding,
            });
        }
    }
    // Calculate asset statistics
    const assetStats = {
        total: assets.length,
        available: assets.filter((a) => a.status === 'available').length,
        reserved: assets.filter((a) => a.status === 'reserved' || a.status === 'checked_out').length,
        maintenance: assets.filter((a) => a.status === 'maintenance' || a.status === 'damaged').length,
    };
    // Calculate staff workload
    const staffWorkload = staffMembers.map((s) => ({
        id: s.id,
        name: s.name,
        skills: s.skills,
        shootsCountNext30Days: s.projectTeam.length,
    }));
    const responseData = {
        metrics: {
            totalBookings: projects.length,
            expectedRevenue: totalBilled,
            collectedPayments: totalCollected,
            outstandingBalance: Math.max(0, totalBilled - totalCollected),
            overdueAmount: totalOverdue,
        },
        upcomingEvents,
        unassignedEvents,
        pendingEditing,
        overdueInvoicesList,
        assetStats,
        staffWorkload,
    };
    appCache.set(cacheKey, responseData, 600);
    return res.json(responseData);
}

/**
 * Freelancer-focused Dashboard Metrics & Operational Feed
 * Computes KPIs, recent lists, pending payments, enquiries, and 6-month Revenue vs Expenses chart.
 */
export async function getFreelancerDashboardMetrics(req, res) {
    const studioId = req.studioId;
    const cacheKey = `freelancer-dashboard:${studioId}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    const now = new Date();
    const today = startOfDay(now);
    const next30Days = endOfDay(addDays(today, 30));
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);
    const sixMonthsAgo = startOfMonth(subMonths(now, 5));

    const [
        totalClients,
        projects,
        allEvents,
        invoices,
        payments,
        expenses,
    ] = await Promise.all([
        prisma.client.count({ where: { studioId, status: 'active' } }),
        prisma.project.findMany({
            where: { studioId },
            include: {
                client: { select: { id: true, name: true, phone: true, email: true } },
                projectEvents: {
                    orderBy: { eventDate: 'asc' },
                    take: 1,
                    select: { id: true, eventType: true, eventDate: true, venueName: true, status: true },
                },
                invoices: {
                    where: { status: { notIn: ['cancelled', 'draft'] } },
                    select: { id: true, totalAmount: true },
                },
                clientPayments: {
                    where: { status: 'confirmed' },
                    select: { id: true, amount: true, paymentDate: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        }),
        prisma.projectEvent.findMany({
            where: { studioId },
            select: {
                id: true,
                projectId: true,
                eventType: true,
                eventDate: true,
                startTime: true,
                endTime: true,
                venueName: true,
                status: true,
                project: {
                    select: {
                        id: true,
                        name: true,
                        quotedAmount: true,
                        client: { select: { id: true, name: true, phone: true } },
                    },
                },
            },
            orderBy: { eventDate: 'asc' },
        }),
        prisma.invoice.findMany({
            where: { studioId, status: { notIn: ['cancelled', 'draft'] } },
            select: { id: true, totalAmount: true },
        }),
        prisma.clientPayment.findMany({
            where: { studioId, status: 'confirmed' },
            select: { id: true, amount: true, paymentDate: true },
        }),
        prisma.eventExpense.findMany({
            where: { studioId },
            include: {
                category: { select: { id: true, name: true, color: true } },
                project: { select: { id: true, name: true, projectCode: true } },
            },
            orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
        }),
    ]);

    const upcomingShoots = allEvents.filter(
        (e) => e.status !== 'cancelled' && e.status !== 'completed' && new Date(e.eventDate) >= today && new Date(e.eventDate) <= next30Days
    );
    const upcomingEventsCount = allEvents.filter(
        (e) => e.status !== 'cancelled' && e.status !== 'completed' && new Date(e.eventDate) >= today
    ).length;
    const completedEventsCount = allEvents.filter(
        (e) => e.status === 'completed' || (e.status !== 'cancelled' && new Date(e.eventDate) < today)
    ).length;

    // Total & Monthly revenue / expenses using integer paise
    let monthlyRevenuePaise = 0;
    let totalCollectedPaise = 0;
    for (const pay of payments) {
        const amtPaise = toPaise(pay.amount);
        totalCollectedPaise += amtPaise;
        const pDate = new Date(pay.paymentDate);
        if (pDate >= monthStart && pDate <= monthEnd) {
            monthlyRevenuePaise += amtPaise;
        }
    }

    let monthlyExpensesPaise = 0;
    let totalExpensesPaise = 0;
    for (const exp of expenses) {
        const amtPaise = toPaise(exp.amount);
        totalExpensesPaise += amtPaise;
        const eDate = new Date(exp.expenseDate);
        if (eDate >= monthStart && eDate <= monthEnd) {
            monthlyExpensesPaise += amtPaise;
        }
    }

    // Pending payments across all active projects
    let totalContractedPaise = 0;
    let totalPendingPaise = 0;
    const pendingPaymentsList = [];

    for (const p of projects) {
        if (p.status === 'cancelled') continue;
        const invTotalPaise = p.invoices.reduce((sum, i) => sum + toPaise(i.totalAmount), 0);
        const projRevPaise = invTotalPaise > 0 ? invTotalPaise : toPaise(p.quotedAmount);
        const projPaidPaise = p.clientPayments.reduce((sum, pay) => sum + toPaise(pay.amount), 0);
        const pendingPaise = Math.max(0, projRevPaise - projPaidPaise);
        totalContractedPaise += projRevPaise;
        totalPendingPaise += pendingPaise;
        if (pendingPaise > 0) {
            pendingPaymentsList.push({
                projectId: p.id,
                projectName: p.name,
                projectCode: p.projectCode,
                clientName: p.client?.name || 'Client',
                clientPhone: p.client?.phone || null,
                totalAmount: fromPaise(projRevPaise),
                paidAmount: fromPaise(projPaidPaise),
                pendingAmount: fromPaise(pendingPaise),
                eventDate: p.projectEvents?.[0]?.eventDate || p.bookingDate || p.createdAt,
            });
        }
    }

    const totalRevenueBasePaise = Math.max(totalContractedPaise, totalCollectedPaise);
    const totalProfitPaise = totalRevenueBasePaise - totalExpensesPaise;

    // Build 6-month trend buckets
    const monthBuckets = [];
    const bucketMap = new Map();
    for (let i = 5; i >= 0; i--) {
        const d = subMonths(now, i);
        const key = format(d, 'yyyy-MM');
        const bucket = {
            monthKey: key,
            monthLabel: format(d, 'MMM yyyy'),
            shortMonth: format(d, 'MMM'),
            revenuePaise: 0,
            expensesPaise: 0,
        };
        monthBuckets.push(bucket);
        bucketMap.set(key, bucket);
    }

    for (const pay of payments) {
        const d = new Date(pay.paymentDate);
        if (d >= sixMonthsAgo) {
            const key = format(d, 'yyyy-MM');
            const b = bucketMap.get(key);
            if (b) b.revenuePaise += toPaise(pay.amount);
        }
    }
    for (const exp of expenses) {
        const d = new Date(exp.expenseDate);
        if (d >= sixMonthsAgo) {
            const key = format(d, 'yyyy-MM');
            const b = bucketMap.get(key);
            if (b) b.expensesPaise += toPaise(exp.amount);
        }
    }

    const monthlyTrend = monthBuckets.map((b) => ({
        monthKey: b.monthKey,
        monthLabel: b.monthLabel,
        shortMonth: b.shortMonth,
        revenue: fromPaise(b.revenuePaise),
        expenses: fromPaise(b.expensesPaise),
        profit: fromPaise(b.revenuePaise - b.expensesPaise),
    }));

    const recentBookings = projects
        .filter((p) => !['enquiry', 'cancelled'].includes(p.status))
        .slice(0, 6)
        .map((p) => ({
            id: p.id,
            name: p.name,
            projectCode: p.projectCode,
            projectType: p.projectType,
            status: p.status,
            quotedAmount: fromPaise(toPaise(p.quotedAmount)),
            clientName: p.client?.name || 'Client',
            eventDate: p.projectEvents?.[0]?.eventDate || p.bookingDate || p.createdAt,
        }));

    const recentEnquiries = projects
        .filter((p) => ['enquiry', 'quoted'].includes(p.status))
        .slice(0, 6)
        .map((p) => ({
            id: p.id,
            name: p.name,
            projectType: p.projectType,
            status: p.status,
            quotedAmount: fromPaise(toPaise(p.quotedAmount)),
            clientName: p.client?.name || 'Client',
            clientPhone: p.client?.phone || null,
            createdAt: p.createdAt,
        }));

    const recentExpenses = expenses.slice(0, 6).map((e) => ({
        id: e.id,
        title: e.title,
        amount: fromPaise(toPaise(e.amount)),
        expenseDate: e.expenseDate,
        paymentMethod: e.paymentMethod,
        categoryName: e.category?.name || 'Other Expenses',
        categoryColor: e.category?.color || '#6366f1',
        projectId: e.projectId,
        projectName: e.project?.name || 'Event',
    }));

    const responseData = {
        metrics: {
            totalClients,
            totalBookings: projects.length,
            upcomingEvents: upcomingEventsCount,
            completedEvents: completedEventsCount,
            monthlyRevenue: fromPaise(monthlyRevenuePaise),
            monthlyExpenses: fromPaise(monthlyExpensesPaise),
            pendingPayments: fromPaise(totalPendingPaise),
            totalProfit: fromPaise(totalProfitPaise),
            monthlyProfit: fromPaise(monthlyRevenuePaise - monthlyExpensesPaise),
            totalCollected: fromPaise(totalCollectedPaise),
            totalExpenses: fromPaise(totalExpensesPaise),
            invoicesCount: invoices.length,
        },
        upcomingShoots: upcomingShoots.slice(0, 8),
        recentBookings,
        recentExpenses,
        pendingPaymentsList: pendingPaymentsList.slice(0, 8),
        recentEnquiries,
        monthlyTrend,
    };

    appCache.set(cacheKey, responseData, 300);
    return res.json(responseData);
}

/**
 * Helper to compute date range filters for exports
 */
function getDateBounds({ period, year, month, quarter, startDate, endDate }) {
    const now = new Date();
    const currentYear = year ? parseInt(year, 10) : now.getFullYear();

    if (period === 'custom' && startDate && endDate) {
        return {
            gte: new Date(startDate),
            lte: new Date(new Date(endDate).setHours(23, 59, 59, 999)),
        };
    }

    if (period === 'month') {
        const targetMonth = month ? parseInt(month, 10) - 1 : now.getMonth();
        const start = new Date(currentYear, targetMonth, 1, 0, 0, 0, 0);
        const end = new Date(currentYear, targetMonth + 1, 0, 23, 59, 59, 999);
        return { gte: start, lte: end };
    }

    if (period === 'year') {
        const start = new Date(currentYear, 0, 1, 0, 0, 0, 0);
        const end = new Date(currentYear, 11, 31, 23, 59, 59, 999);
        return { gte: start, lte: end };
    }

    if (period === 'fy') {
        // Indian Financial Year: Apr 1 of fyStartYear to Mar 31 of fyStartYear + 1
        const fyStartYear = year ? parseInt(year, 10) : (now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1);
        const start = new Date(fyStartYear, 3, 1, 0, 0, 0, 0); // Apr 1
        const end = new Date(fyStartYear + 1, 2, 31, 23, 59, 59, 999); // Mar 31
        return { gte: start, lte: end };
    }

    if (period === 'quarter') {
        const q = quarter ? parseInt(quarter, 10) : (Math.floor(now.getMonth() / 3) + 1);
        const qMonths = {
            1: [3, 5],   // Apr - Jun (Q1)
            2: [6, 8],   // Jul - Sep (Q2)
            3: [9, 11],  // Oct - Dec (Q3)
            4: [0, 2],   // Jan - Mar (Q4)
        };
        const [startM, endM] = qMonths[q] || [3, 5];
        const yr = q === 4 ? currentYear + 1 : currentYear;
        const start = new Date(yr, startM, 1, 0, 0, 0, 0);
        const end = new Date(yr, endM + 1, 0, 23, 59, 59, 999);
        return { gte: start, lte: end };
    }

    return null;
}

function escapeCsvCell(val) {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
}

/**
 * Universal Studio Data Export Controller
 * Supports: Financial/Tax Ledger, Shoots/Projects, and Clients
 * Periods: Yearly (Calendar & Financial Year), Monthly, Quarterly, Custom, or All Time
 */
export async function exportStudioData(req, res) {
    try {
        const studioId = req.studioId;
        const {
            type = 'financial',
            period = 'all',
            year,
            month,
            quarter,
            startDate,
            endDate,
            format = 'csv',
        } = req.query;

        const dateBounds = getDateBounds({ period, year, month, quarter, startDate, endDate });

        const safeDateToIsoDate = (d) => {
            if (!d) return '';
            try {
                const date = d instanceof Date ? d : new Date(d);
                if (isNaN(date.getTime())) return '';
                return date.toISOString().split('T')[0];
            } catch {
                return '';
            }
        };

        if (type === 'financial') {
            const where = { studioId, status: { notIn: ['cancelled', 'draft'] } };
            if (dateBounds) {
                where.issueDate = dateBounds;
            }

            const invoices = await prisma.invoice.findMany({
                where,
                include: {
                    project: {
                        include: { client: true },
                    },
                    clientPayments: {
                        where: { status: 'confirmed' },
                    },
                    studio: true,
                },
                orderBy: { issueDate: 'desc' },
            });

            const headers = [
                'Invoice Number',
                'Issue Date',
                'Due Date',
                'Client Name',
                'Client Phone',
                'Client Email',
                'Client GSTIN',
                'Studio GSTIN',
                'Project Code',
                'Project Name',
                'Subtotal (INR)',
                'Discount (INR)',
                'Tax Amount (INR)',
                'Total Amount (INR)',
                'Paid Amount (INR)',
                'Balance Outstanding (INR)',
                'Status',
                'Payment Methods',
                'Transaction References',
                'Latest Payment Date',
                'Notes',
            ];

            const rows = invoices.map((inv) => {
                const subtotal = Number(inv.subtotal || 0);
                const discount = Number(inv.discountAmount || 0);
                const tax = Number(inv.taxAmount || 0);
                const total = Number(inv.totalAmount || 0);
                const paid = inv.clientPayments.reduce((s, p) => s + Number(p.amount), 0);
                const outstanding = Math.max(0, total - paid);
                const paymentMethods = [...new Set(inv.clientPayments.map((p) => p.paymentMethod))].join(', ');
                const refs = inv.clientPayments.map((p) => p.transactionReference).filter(Boolean).join(', ');
                const latestPayDate = safeDateToIsoDate(inv.clientPayments[0]?.paymentDate);

                return [
                    inv.invoiceNumber,
                    safeDateToIsoDate(inv.issueDate),
                    safeDateToIsoDate(inv.dueDate),
                    inv.project?.client?.name || '',
                    inv.project?.client?.phone || '',
                    inv.project?.client?.email || '',
                    inv.project?.client?.gstNumber || '',
                    inv.gstNumber || inv.studio?.gstNumber || '',
                    inv.project?.projectCode || '',
                    inv.project?.name || '',
                    subtotal.toFixed(2),
                    discount.toFixed(2),
                    tax.toFixed(2),
                    total.toFixed(2),
                    paid.toFixed(2),
                    outstanding.toFixed(2),
                    inv.status,
                    paymentMethods,
                    refs,
                    latestPayDate,
                    inv.notes || '',
                ];
            });

            if (format === 'json') {
                return res.json({ type, count: rows.length, headers, rows });
            }

            const csvContent = [
                headers.map(escapeCsvCell).join(','),
                ...rows.map((row) => row.map(escapeCsvCell).join(',')),
            ].join('\r\n');

            const filename = `photostudio_financial_ledger_${period}_${Date.now()}.csv`;
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.write('\uFEFF'); // UTF-8 BOM
            res.write(csvContent);
            return res.end();
        }

        if (type === 'shoots') {
            const where = { studioId };
            if (dateBounds) {
                where.createdAt = dateBounds;
            }

            const projects = await prisma.project.findMany({
                where,
                include: {
                    client: true,
                    projectEvents: {
                        include: {
                            projectTeam: {
                                include: { staffProfile: true },
                            },
                        },
                    },
                    invoices: {
                        include: {
                            clientPayments: { where: { status: 'confirmed' } },
                        },
                    },
                },
                orderBy: { createdAt: 'desc' },
            });

            const headers = [
                'Project Code',
                'Project Name',
                'Client Name',
                'Client Phone',
                'Client Email',
                'Project Type',
                'Package Name',
                'Quoted Amount (INR)',
                'Status',
                'Booking Date',
                'Events Count',
                'Event Types',
                'Event Dates',
                'Venues',
                'Assigned Crew',
                'Total Invoiced (INR)',
                'Total Collected (INR)',
                'Balance Due (INR)',
                'Created Date',
            ];

            const rows = projects.map((p) => {
                const totalInvoiced = p.invoices.reduce((sum, inv) => sum + Number(inv.totalAmount), 0);
                const totalCollected = p.invoices.reduce(
                    (sum, inv) => sum + inv.clientPayments.reduce((s, pay) => s + Number(pay.amount), 0),
                    0
                );
                const balanceDue = Math.max(0, totalInvoiced - totalCollected);
                const eventTypes = p.projectEvents.map((e) => e.eventType).join('; ');
                const eventDates = p.projectEvents
                    .map((e) => safeDateToIsoDate(e.eventDate))
                    .filter(Boolean)
                    .join('; ');
                const venues = p.projectEvents.map((e) => e.venueName).filter(Boolean).join('; ');
                const crew = [
                    ...new Set(
                        p.projectEvents.flatMap((e) => e.projectTeam.map((t) => t.staffProfile?.name)).filter(Boolean)
                    ),
                ].join(', ');

                return [
                    p.projectCode,
                    p.name,
                    p.client?.name || '',
                    p.client?.phone || '',
                    p.client?.email || '',
                    p.projectType,
                    p.packageName || '',
                    Number(p.quotedAmount).toFixed(2),
                    p.status,
                    safeDateToIsoDate(p.bookingDate),
                    p.projectEvents.length,
                    eventTypes,
                    eventDates,
                    venues,
                    crew,
                    totalInvoiced.toFixed(2),
                    totalCollected.toFixed(2),
                    balanceDue.toFixed(2),
                    safeDateToIsoDate(p.createdAt),
                ];
            });

            if (format === 'json') {
                return res.json({ type, count: rows.length, headers, rows });
            }

            const csvContent = [
                headers.map(escapeCsvCell).join(','),
                ...rows.map((row) => row.map(escapeCsvCell).join(',')),
            ].join('\r\n');

            const filename = `photostudio_shoots_register_${period}_${Date.now()}.csv`;
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.write('\uFEFF');
            res.write(csvContent);
            return res.end();
        }

        if (type === 'clients') {
            const where = { studioId };
            if (dateBounds) {
                where.createdAt = dateBounds;
            }

            const clients = await prisma.client.findMany({
                where,
                include: {
                    projects: {
                        include: {
                            invoices: {
                                include: {
                                    clientPayments: { where: { status: 'confirmed' } },
                                },
                            },
                        },
                    },
                },
                orderBy: { createdAt: 'desc' },
            });

            const headers = [
                'Client Code',
                'Client Name',
                'Phone',
                'Email',
                'Address',
                'Client GSTIN',
                'Client Type',
                'Status',
                'Preferred Contact',
                'Projects Count',
                'Total Lifetime Billed (INR)',
                'Total Lifetime Paid (INR)',
                'Outstanding Dues (INR)',
                'Created Date',
                'Notes',
            ];

            const rows = clients.map((c) => {
                let totalBilled = 0;
                let totalPaid = 0;
                c.projects.forEach((p) => {
                    p.invoices.forEach((inv) => {
                        totalBilled += Number(inv.totalAmount);
                        totalPaid += inv.clientPayments.reduce((s, pay) => s + Number(pay.amount), 0);
                    });
                });
                const outstanding = Math.max(0, totalBilled - totalPaid);

                return [
                    c.clientCode,
                    c.name,
                    c.phone || '',
                    c.email || '',
                    c.address || '',
                    c.gstNumber || '',
                    c.clientType,
                    c.status,
                    c.preferredContact,
                    c.projects.length,
                    totalBilled.toFixed(2),
                    totalPaid.toFixed(2),
                    outstanding.toFixed(2),
                    safeDateToIsoDate(c.createdAt),
                    c.notes || '',
                ];
            });

            if (format === 'json') {
                return res.json({ type, count: rows.length, headers, rows });
            }

            const csvContent = [
                headers.map(escapeCsvCell).join(','),
                ...rows.map((row) => row.map(escapeCsvCell).join(',')),
            ].join('\r\n');

            const filename = `photostudio_clients_register_${period}_${Date.now()}.csv`;
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.write('\uFEFF');
            res.write(csvContent);
            return res.end();
        }

        if (type === 'expenses') {
            const where = { studioId };
            if (dateBounds) {
                where.expenseDate = dateBounds;
            }
            const expenses = await prisma.eventExpense.findMany({
                where,
                include: {
                    category: true,
                    project: { include: { client: true } },
                    event: true,
                },
                orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
            });

            const headers = [
                'Expense ID',
                'Expense Date',
                'Project Code',
                'Project / Event',
                'Client Name',
                'Shoot Event',
                'Category',
                'Title',
                'Description',
                'Amount (INR)',
                'Payment Method',
                'Paid By',
                'Notes',
            ];

            const rows = expenses.map((e) => [
                e.id,
                safeDateToIsoDate(e.expenseDate),
                e.project?.projectCode || '',
                e.project?.name || '',
                e.project?.client?.name || '',
                e.event?.eventType || '',
                e.category?.name || '',
                e.title,
                e.description || '',
                fromPaise(toPaise(e.amount)).toFixed(2),
                e.paymentMethod,
                e.paidBy || '',
                e.notes || '',
            ]);

            if (format === 'json') {
                return res.json({ type, count: rows.length, headers, rows });
            }

            const csvContent = [
                headers.map(escapeCsvCell).join(','),
                ...rows.map((row) => row.map(escapeCsvCell).join(',')),
            ].join('\r\n');

            const filename = `photostudio_event_expenses_${period}_${Date.now()}.csv`;
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.write('\uFEFF');
            res.write(csvContent);
            return res.end();
        }

        return res.status(400).json({ error: `Unknown export type: ${type}` });
    } catch (err) {
        console.error('[EXPORT] Error exporting studio data:', err);
        return res.status(500).json({ error: err.message || 'Export failed' });
    }
}
