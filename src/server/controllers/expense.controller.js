import crypto from 'crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { appCache } from '../utils/cache.js';
import { toPaise, fromPaise } from '../services/money.service.js';
import {
    ensureDefaultCategories,
    computeProjectFinancialSummary,
    sanitizePublicExpenseShare,
    DEFAULT_VISIBILITY_SETTINGS,
} from '../services/expense.service.js';

const createCategorySchema = z.object({
    name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(60),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#6366f1'),
});

const createExpenseSchema = z.object({
    projectId: z.string().min(1, 'Project is required'),
    eventId: z.string().optional().nullable(),
    categoryId: z.string().min(1, 'Category is required'),
    title: z.string().trim().min(2, 'Expense title is required').max(160),
    description: z.string().optional().nullable(),
    amount: z.union([z.number(), z.string().regex(/^\d+(\.\d{1,2})?$/).transform(Number)])
        .refine((val) => Number(val) > 0, { message: 'Amount must be greater than zero' }),
    paymentMethod: z.enum(['upi', 'cash', 'bank_transfer', 'card', 'other']).default('upi'),
    expenseDate: z.string().optional().nullable(),
    paidBy: z.string().optional().nullable(),
    receiptUrl: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
});

const updateExpenseSchema = createExpenseSchema.partial();

const createShareSchema = z.object({
    visibilitySettings: z.object({
        showExpenseBreakdown: z.boolean().default(true),
        showTotalAmount: z.boolean().default(true),
        showClientPaymentDetails: z.boolean().default(true),
        showPhotographerContact: z.boolean().default(true),
        showPaymentQr: z.boolean().default(false),
    }).optional(),
    expiresInDays: z.number().int().min(1).max(365).optional().nullable(),
});

export async function getExpenseCategories(req, res) {
    const studioId = req.studioId;
    const cacheKey = `expense-categories:${studioId}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }
    const categories = await ensureDefaultCategories(studioId);
    appCache.set(cacheKey, categories, 600);
    return res.json(categories);
}

export async function createExpenseCategory(req, res) {
    try {
        const studioId = req.studioId;
        const data = createCategorySchema.parse(req.body);
        const existing = await prisma.expenseCategory.findFirst({
            where: { studioId, name: data.name },
        });
        if (existing) {
            return res.status(400).json({ error: `Category "${data.name}" already exists.` });
        }

        const category = await prisma.expenseCategory.create({
            data: {
                studioId,
                name: data.name,
                color: data.color,
                isDefault: false,
            },
        });
        appCache.invalidateStudio(studioId);
        return res.status(201).json(category);
    } catch (err) {
        if (err.name === 'ZodError') {
            return res.status(400).json({ error: err.errors?.[0]?.message || 'Validation failed' });
        }
        return res.status(500).json({ error: err.message || 'Failed to create category' });
    }
}

export async function deleteExpenseCategory(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const category = await prisma.expenseCategory.findFirst({
        where: { id, studioId },
        include: { _count: { select: { expenses: true } } },
    });
    if (!category) {
        return res.status(404).json({ error: 'Category not found' });
    }
    if (category.isDefault) {
        return res.status(400).json({ error: 'Default categories cannot be deleted.' });
    }
    if (category._count.expenses > 0) {
        return res.status(400).json({ error: 'Cannot delete category with linked expenses.' });
    }
    await prisma.expenseCategory.delete({ where: { id } });
    appCache.invalidateStudio(studioId);
    return res.json({ message: 'Category deleted' });
}

function buildExpenseWhere(studioId, query) {
    const { projectId, eventId, categoryId, startDate, endDate, search } = query;
    const where = { studioId };

    if (projectId && projectId !== 'all') where.projectId = projectId;
    if (eventId && eventId !== 'all') where.eventId = eventId;
    if (categoryId && categoryId !== 'all') where.categoryId = categoryId;

    if (startDate || endDate) {
        where.expenseDate = {};
        if (startDate) where.expenseDate.gte = new Date(startDate);
        if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            where.expenseDate.lte = end;
        }
    }

    if (search && String(search).trim() !== '') {
        const q = String(search).trim();
        where.OR = [
            { title: { contains: q } },
            { description: { contains: q } },
            { paidBy: { contains: q } },
            { project: { name: { contains: q } } },
            { category: { name: { contains: q } } },
        ];
    }
    return where;
}

export async function getExpenses(req, res) {
    const studioId = req.studioId;
    const { projectId = 'all', eventId = 'all', categoryId = 'all', startDate = '', endDate = '', search = '', page = '1', limit = '100' } = req.query;
    const cacheKey = `expenses:${studioId}:${projectId}:${eventId}:${categoryId}:${startDate}:${endDate}:${search}:${page}:${limit}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }
    const where = buildExpenseWhere(studioId, req.query);
    const take = Math.min(200, Math.max(1, parseInt(limit, 10) || 100));
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const skip = (pageNum - 1) * take;

    const [expenses, total, allMatchingAmounts] = await Promise.all([
        prisma.eventExpense.findMany({
            where,
            include: {
                category: { select: { id: true, name: true, color: true, isDefault: true } },
                project: {
                    select: {
                        id: true,
                        name: true,
                        projectCode: true,
                        quotedAmount: true,
                        client: { select: { id: true, name: true } },
                    },
                },
                event: { select: { id: true, eventType: true, eventDate: true } },
            },
            orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
            skip,
            take,
        }),
        prisma.eventExpense.count({ where }),
        prisma.eventExpense.findMany({
            where,
            select: { amount: true },
        }),
    ]);

    const totalPaise = allMatchingAmounts.reduce((sum, item) => sum + toPaise(item.amount), 0);

    const responseData = {
        data: expenses.map((e) => ({
            ...e,
            amount: fromPaise(toPaise(e.amount)),
        })),
        summary: {
            totalExpenses: fromPaise(totalPaise),
            count: total,
        },
        pagination: {
            total,
            page: pageNum,
            limit: take,
            totalPages: Math.ceil(total / take),
        },
    };
    appCache.set(cacheKey, responseData, 300);
    return res.json(responseData);
}

export async function exportExpensesCsv(req, res) {
    const studioId = req.studioId;
    const where = buildExpenseWhere(studioId, req.query);

    const expenses = await prisma.eventExpense.findMany({
        where,
        include: {
            category: true,
            project: { include: { client: true } },
            event: true,
        },
        orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    });

    const escapeCsv = (val) => {
        if (val === null || val === undefined) return '""';
        return `"${String(val).replace(/"/g, '""')}"`;
    };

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
        e.expenseDate ? new Date(e.expenseDate).toISOString().split('T')[0] : '',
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

    const csvContent = [
        headers.map(escapeCsv).join(','),
        ...rows.map((r) => r.map(escapeCsv).join(',')),
    ].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="event_expenses_${Date.now()}.csv"`);
    res.write('\uFEFF');
    res.write(csvContent);
    return res.end();
}

export async function getExpenseById(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const expense = await prisma.eventExpense.findFirst({
        where: { id, studioId },
        include: {
            category: true,
            project: { select: { id: true, name: true, projectCode: true, client: true } },
            event: true,
        },
    });
    if (!expense) {
        return res.status(404).json({ error: 'Expense not found in this workspace' });
    }
    return res.json({
        ...expense,
        amount: fromPaise(toPaise(expense.amount)),
    });
}

export async function getProjectExpenses(req, res) {
    const studioId = req.studioId;
    const { projectId } = req.params;

    const project = await prisma.project.findFirst({
        where: { id: projectId, studioId },
        select: { id: true, name: true, projectCode: true },
    });
    if (!project) {
        return res.status(404).json({ error: 'Project not found in this workspace' });
    }

    const expenses = await prisma.eventExpense.findMany({
        where: { studioId, projectId },
        include: {
            category: { select: { id: true, name: true, color: true, isDefault: true } },
            event: { select: { id: true, eventType: true, eventDate: true } },
        },
        orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    });

    const totalPaise = expenses.reduce((sum, e) => sum + toPaise(e.amount), 0);

    return res.json({
        project,
        data: expenses.map((e) => ({
            ...e,
            amount: fromPaise(toPaise(e.amount)),
        })),
        totalExpenses: fromPaise(totalPaise),
    });
}

export async function createExpense(req, res) {
    try {
        const studioId = req.studioId;
        const data = createExpenseSchema.parse(req.body);

        const [project, category] = await Promise.all([
            prisma.project.findFirst({ where: { id: data.projectId, studioId } }),
            prisma.expenseCategory.findFirst({ where: { id: data.categoryId, studioId } }),
        ]);

        if (!project) {
            return res.status(404).json({ error: 'Project not found in this workspace' });
        }
        if (!category) {
            return res.status(404).json({ error: 'Expense category not found in this workspace' });
        }
        if (data.eventId) {
            const event = await prisma.projectEvent.findFirst({
                where: { id: data.eventId, projectId: data.projectId, studioId },
            });
            if (!event) {
                return res.status(404).json({ error: 'Selected shoot event does not belong to this project' });
            }
        }

        const expense = await prisma.eventExpense.create({
            data: {
                studioId,
                projectId: data.projectId,
                eventId: data.eventId || null,
                categoryId: data.categoryId,
                title: data.title,
                description: data.description || null,
                amount: new Prisma.Decimal(fromPaise(toPaise(data.amount)).toFixed(2)),
                paymentMethod: data.paymentMethod,
                expenseDate: data.expenseDate ? new Date(data.expenseDate) : new Date(),
                paidBy: data.paidBy || req.user?.name || null,
                receiptUrl: data.receiptUrl || null,
                notes: data.notes || null,
                createdBy: req.user?.name || null,
            },
            include: {
                category: true,
                project: { select: { id: true, name: true, projectCode: true, client: { select: { id: true, name: true } } } },
                event: { select: { id: true, eventType: true, eventDate: true } },
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'EXPENSE_CREATED',
            entityType: 'EventExpense',
            entityId: expense.id,
            after: { title: expense.title, amount: Number(expense.amount), projectId: expense.projectId },
        });
        appCache.invalidateStudio(studioId);

        return res.status(201).json({
            ...expense,
            amount: fromPaise(toPaise(expense.amount)),
        });
    } catch (err) {
        if (err.name === 'ZodError') {
            return res.status(400).json({ error: err.errors?.[0]?.message || 'Validation failed' });
        }
        return res.status(500).json({ error: err.message || 'Failed to create expense' });
    }
}

export async function updateExpense(req, res) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;
        const existing = await prisma.eventExpense.findFirst({ where: { id, studioId } });
        if (!existing) {
            return res.status(404).json({ error: 'Expense not found in this workspace' });
        }

        const data = updateExpenseSchema.parse(req.body);
        const targetProjectId = data.projectId || existing.projectId;

        if (data.projectId && data.projectId !== existing.projectId) {
            const proj = await prisma.project.findFirst({ where: { id: data.projectId, studioId } });
            if (!proj) return res.status(404).json({ error: 'Target project not found in this workspace' });
        }
        if (data.categoryId) {
            const cat = await prisma.expenseCategory.findFirst({ where: { id: data.categoryId, studioId } });
            if (!cat) return res.status(404).json({ error: 'Expense category not found in this workspace' });
        }
        if (data.eventId) {
            const evt = await prisma.projectEvent.findFirst({
                where: { id: data.eventId, projectId: targetProjectId, studioId },
            });
            if (!evt) return res.status(404).json({ error: 'Event does not belong to this project' });
        }

        const updated = await prisma.eventExpense.update({
            where: { id },
            data: {
                ...(data.projectId ? { projectId: data.projectId } : {}),
                ...(data.eventId !== undefined ? { eventId: data.eventId || null } : {}),
                ...(data.categoryId ? { categoryId: data.categoryId } : {}),
                ...(data.title ? { title: data.title } : {}),
                ...(data.description !== undefined ? { description: data.description || null } : {}),
                ...(data.amount !== undefined
                    ? { amount: new Prisma.Decimal(fromPaise(toPaise(data.amount)).toFixed(2)) }
                    : {}),
                ...(data.paymentMethod ? { paymentMethod: data.paymentMethod } : {}),
                ...(data.expenseDate !== undefined
                    ? { expenseDate: data.expenseDate ? new Date(data.expenseDate) : existing.expenseDate }
                    : {}),
                ...(data.paidBy !== undefined ? { paidBy: data.paidBy || null } : {}),
                ...(data.receiptUrl !== undefined ? { receiptUrl: data.receiptUrl || null } : {}),
                ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
            },
            include: {
                category: true,
                project: { select: { id: true, name: true, projectCode: true, client: { select: { id: true, name: true } } } },
                event: { select: { id: true, eventType: true, eventDate: true } },
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'EXPENSE_UPDATED',
            entityType: 'EventExpense',
            entityId: id,
            before: { title: existing.title, amount: Number(existing.amount) },
            after: { title: updated.title, amount: Number(updated.amount) },
        });
        appCache.invalidateStudio(studioId);

        return res.json({
            ...updated,
            amount: fromPaise(toPaise(updated.amount)),
        });
    } catch (err) {
        if (err.name === 'ZodError') {
            return res.status(400).json({ error: err.errors?.[0]?.message || 'Validation failed' });
        }
        return res.status(500).json({ error: err.message || 'Failed to update expense' });
    }
}

export async function duplicateExpense(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const existing = await prisma.eventExpense.findFirst({ where: { id, studioId } });
    if (!existing) {
        return res.status(404).json({ error: 'Expense not found in this workspace' });
    }

    const duplicated = await prisma.eventExpense.create({
        data: {
            studioId,
            projectId: existing.projectId,
            eventId: existing.eventId,
            categoryId: existing.categoryId,
            title: `${existing.title} (Copy)`.slice(0, 160),
            description: existing.description,
            amount: existing.amount,
            paymentMethod: existing.paymentMethod,
            expenseDate: new Date(),
            paidBy: existing.paidBy,
            receiptUrl: existing.receiptUrl,
            notes: existing.notes,
            createdBy: req.user?.name || null,
        },
        include: {
            category: true,
            project: { select: { id: true, name: true, projectCode: true, client: { select: { id: true, name: true } } } },
            event: { select: { id: true, eventType: true, eventDate: true } },
        },
    });

    appCache.invalidateStudio(studioId);
    return res.status(201).json({
        ...duplicated,
        amount: fromPaise(toPaise(duplicated.amount)),
    });
}

export async function deleteExpense(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const existing = await prisma.eventExpense.findFirst({ where: { id, studioId } });
    if (!existing) {
        return res.status(404).json({ error: 'Expense not found in this workspace' });
    }

    await prisma.eventExpense.delete({ where: { id } });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'EXPENSE_DELETED',
        entityType: 'EventExpense',
        entityId: id,
        before: { title: existing.title, amount: Number(existing.amount), projectId: existing.projectId },
    });
    appCache.invalidateStudio(studioId);

    return res.json({ message: 'Expense deleted successfully' });
}

export async function getProjectFinancialSummary(req, res) {
    const studioId = req.studioId;
    const { projectId } = req.params;
    const cacheKey = `project-summary:${studioId}:${projectId}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    const catCacheKey = `expense-categories:${studioId}`;
    if (!appCache.get(catCacheKey)) {
        const cats = await ensureDefaultCategories(studioId);
        appCache.set(catCacheKey, cats, 600);
    }

    const project = await prisma.project.findFirst({
        where: { id: projectId, studioId },
        include: {
            studio: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    phone: true,
                    address: true,
                    city: true,
                    businessType: true,
                    logoUrl: true,
                    upiId: true,
                    upiPayeeName: true,
                    gstNumber: true,
                },
            },
            client: true,
            projectEvents: {
                orderBy: { eventDate: 'asc' },
                select: { id: true, eventType: true, eventDate: true, venueName: true, status: true },
            },
            invoices: {
                select: { id: true, invoiceNumber: true, totalAmount: true, status: true, dueDate: true },
            },
            clientPayments: {
                orderBy: { paymentDate: 'desc' },
            },
            eventExpenses: {
                include: {
                    category: { select: { id: true, name: true, color: true, isDefault: true } },
                    event: { select: { id: true, eventType: true, eventDate: true } },
                },
                orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
            },
            expenseShares: {
                orderBy: { createdAt: 'desc' },
            },
            paymentRequests: {
                orderBy: { createdAt: 'desc' },
            },
        },
    });

    if (!project) {
        return res.status(404).json({ error: 'Project not found in this workspace' });
    }

    const summary = computeProjectFinancialSummary({
        project,
        expenses: project.eventExpenses,
        invoices: project.invoices,
        payments: project.clientPayments,
        paymentRequests: project.paymentRequests,
    });

    const responseData = {
        studio: project.studio,
        project: {
            id: project.id,
            name: project.name,
            projectCode: project.projectCode,
            projectType: project.projectType,
            packageName: project.packageName,
            quotedAmount: fromPaise(toPaise(project.quotedAmount)),
            status: project.status,
            bookingDate: project.bookingDate,
            createdAt: project.createdAt,
            client: project.client,
            projectEvents: project.projectEvents,
        },
        summary,
        expenses: project.eventExpenses.map((e) => ({
            ...e,
            amount: fromPaise(toPaise(e.amount)),
        })),
        payments: project.clientPayments.map((p) => ({
            ...p,
            amount: fromPaise(toPaise(p.amount)),
        })),
        shares: project.expenseShares,
        paymentRequests: project.paymentRequests.map((pr) => ({
            ...pr,
            amount: fromPaise(toPaise(pr.amount)),
        })),
    };
    appCache.set(cacheKey, responseData, 300);
    return res.json(responseData);
}

export async function createExpenseShare(req, res) {
    try {
        const studioId = req.studioId;
        const { projectId } = req.params;
        const data = createShareSchema.parse(req.body || {});

        const project = await prisma.project.findFirst({ where: { id: projectId, studioId } });
        if (!project) {
            return res.status(404).json({ error: 'Project not found in this workspace' });
        }

        const shareToken = crypto.randomBytes(6).toString('base64url').toUpperCase();
        const visibilitySettings = {
            ...DEFAULT_VISIBILITY_SETTINGS,
            ...(data.visibilitySettings || {}),
        };

        let expiresAt = null;
        if (data.expiresInDays) {
            expiresAt = new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000);
        }

        const share = await prisma.expenseShare.create({
            data: {
                studioId,
                projectId,
                shareToken,
                visibilitySettings: JSON.stringify(visibilitySettings),
                expiresAt,
                isActive: true,
                createdBy: req.user?.name || null,
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'EXPENSE_SHARE_CREATED',
            entityType: 'ExpenseShare',
            entityId: share.id,
            after: { projectId, shareToken, visibilitySettings },
        });

        appCache.invalidateStudio(studioId);
        return res.status(201).json({
            ...share,
            visibilitySettings,
            sharePath: `/shared/event/${share.shareToken}`,
        });
    } catch (err) {
        if (err.name === 'ZodError') {
            return res.status(400).json({ error: err.errors?.[0]?.message || 'Validation failed' });
        }
        return res.status(500).json({ error: err.message || 'Failed to generate share link' });
    }
}

export async function getProjectExpenseShares(req, res) {
    const studioId = req.studioId;
    const { projectId } = req.params;

    const project = await prisma.project.findFirst({ where: { id: projectId, studioId } });
    if (!project) {
        return res.status(404).json({ error: 'Project not found in this workspace' });
    }

    const shares = await prisma.expenseShare.findMany({
        where: { studioId, projectId },
        orderBy: { createdAt: 'desc' },
    });

    return res.json(shares);
}

export async function revokeExpenseShare(req, res) {
    const studioId = req.studioId;
    const { projectId, id } = req.params;

    const share = await prisma.expenseShare.findFirst({
        where: { id, projectId, studioId },
    });
    if (!share) {
        return res.status(404).json({ error: 'Share link not found in this workspace' });
    }

    const updated = await prisma.expenseShare.update({
        where: { id },
        data: { isActive: false },
    });

    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'EXPENSE_SHARE_REVOKED',
        entityType: 'ExpenseShare',
        entityId: id,
    });

    appCache.invalidateStudio(studioId);
    return res.json({
        message: 'Public share link has been revoked',
        share: updated,
    });
}

export async function getPublicExpenseShare(req, res) {
    const { shareToken } = req.params;
    const share = await prisma.expenseShare.findUnique({
        where: { shareToken },
        include: {
            studio: {
                select: {
                    id: true,
                    name: true,
                    businessType: true,
                    logoUrl: true,
                    phone: true,
                    email: true,
                    address: true,
                    city: true,
                },
            },
            project: {
                include: {
                    client: { select: { name: true } },
                    projectEvents: {
                        orderBy: { eventDate: 'asc' },
                        select: { id: true, eventType: true, eventDate: true, venueName: true },
                    },
                    invoices: {
                        select: { id: true, totalAmount: true, status: true },
                    },
                    clientPayments: {
                        select: { amount: true, status: true },
                    },
                    eventExpenses: {
                        include: {
                            category: { select: { id: true, name: true, color: true } },
                            event: { select: { id: true, eventType: true } },
                        },
                        orderBy: { expenseDate: 'asc' },
                    },
                    paymentRequests: {
                        where: { paymentStatus: 'pending' },
                        orderBy: { createdAt: 'desc' },
                        take: 1,
                    },
                },
            },
        },
    });

    if (!share || !share.isActive) {
        return res.status(404).json({ error: 'This shared expense statement link is invalid or has been revoked.' });
    }
    if (share.expiresAt && new Date(share.expiresAt) < new Date()) {
        return res.status(410).json({ error: 'This shared expense statement link has expired.' });
    }

    const summary = computeProjectFinancialSummary({
        project: share.project,
        expenses: share.project.eventExpenses,
        invoices: share.project.invoices,
        payments: share.project.clientPayments,
    });

    const sanitized = sanitizePublicExpenseShare({
        share,
        studio: share.studio,
        project: share.project,
        expenses: share.project.eventExpenses,
        summary,
        activePaymentRequest: share.project.paymentRequests?.[0] || null,
    });

    return res.json(sanitized);
}
