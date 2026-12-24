import { z } from 'zod';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { Prisma } from '@prisma/client';
import { startOfDay, isPast } from 'date-fns';
import { appCache } from '../utils/cache.js';
const createInvoiceSchema = z.object({
    projectId: z.string().min(1, 'Project is required'),
    invoiceNumber: z.string().optional(),
    gstNumber: z.string().optional().nullable(),
    issueDate: z.string().optional(),
    dueDate: z.string(),
    discountAmount: z.number().min(0).default(0),
    taxAmount: z.number().min(0).default(0),
    notes: z.string().optional(),
    status: z.enum(['draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled']).default('sent'),
    items: z.array(z.object({
        description: z.string().min(1, 'Item description is required'),
        quantity: z.number().int().min(1).default(1),
        unitPrice: z.number().min(0, 'Unit price must be non-negative'),
    })).min(1, 'At least one line item is required'),
});
const recordPaymentSchema = z.object({
    projectId: z.string().min(1),
    invoiceId: z.string().optional(),
    amount: z.number().positive('Payment amount must be greater than zero'),
    paymentDate: z.string().optional(),
    paymentMethod: z.enum(['cash', 'bank_transfer', 'upi', 'card', 'cheque', 'other']).default('bank_transfer'),
    transactionReference: z.string().optional(),
    notes: z.string().optional(),
});
const reversePaymentSchema = z.object({
    paymentId: z.string().min(1),
    reason: z.string().min(3, 'Reversal reason is required for audit history'),
});
export async function getInvoices(req, res) {
    const studioId = req.studioId;
    const { status, projectId, search, page = '1', limit = '50' } = req.query;

    const cacheKey = `invoices:${studioId}:${status || 'all'}:${projectId || 'all'}:${search || ''}:${page}:${limit}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }
    const whereClause = { studioId };
    if (status && status !== 'all') {
        whereClause.status = status;
    }
    if (projectId) {
        whereClause.projectId = projectId;
    }
    if (search) {
        const q = String(search).trim();
        whereClause.OR = [
            { invoiceNumber: { contains: q } },
            { project: { name: { contains: q } } },
            { project: { client: { name: { contains: q } } } },
        ];
    }
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const take = parseInt(limit, 10);
    const [invoices, total] = await Promise.all([
        prisma.invoice.findMany({
            where: whereClause,
            include: {
                studio: {
                    select: {
                        id: true,
                        name: true,
                        phone: true,
                        email: true,
                        address: true,
                        city: true,
                        gstNumber: true,
                    },
                },
                project: {
                    include: { client: true },
                },
                invoiceItems: true,
                clientPayments: {
                    where: { status: 'confirmed' },
                },
            },
            orderBy: { createdAt: 'desc' },
            skip,
            take,
        }),
        prisma.invoice.count({ where: whereClause }),
    ]);
    // Compute calculated balances and dynamic overdue status
    const formatted = invoices.map((inv) => {
        const totalAmount = Number(inv.totalAmount);
        const confirmedPaid = inv.clientPayments.reduce((sum, p) => sum + Number(p.amount), 0);
        const outstanding = Math.max(0, totalAmount - confirmedPaid);
        let calculatedStatus = inv.status;
        if (inv.status !== 'cancelled' && inv.status !== 'draft') {
            if (outstanding <= 0.001) {
                calculatedStatus = 'paid';
            }
            else if (confirmedPaid > 0) {
                calculatedStatus = isPast(startOfDay(new Date(inv.dueDate))) ? 'overdue' : 'partially_paid';
            }
            else if (isPast(startOfDay(new Date(inv.dueDate)))) {
                calculatedStatus = 'overdue';
            }
        }
        return {
            ...inv,
            gstNumber: inv.gstNumber || inv.studio?.gstNumber || null,
            calculatedStatus,
            paidAmount: confirmedPaid,
            outstandingAmount: outstanding,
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
export async function getInvoiceById(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;
    const invoice = await prisma.invoice.findFirst({
        where: { id, studioId },
        include: {
            studio: true,
            project: {
                include: { client: true },
            },
            invoiceItems: true,
            clientPayments: {
                orderBy: { paymentDate: 'desc' },
            },
            reminderLogs: {
                orderBy: { scheduledAt: 'desc' },
                include: { reminderRule: true },
            },
        },
    });
    if (!invoice) {
        return res.status(404).json({ error: 'Invoice not found in this studio' });
    }
    const totalAmount = Number(invoice.totalAmount);
    const confirmedPaid = invoice.clientPayments
        .filter((p) => p.status === 'confirmed')
        .reduce((sum, p) => sum + Number(p.amount), 0);
    const outstanding = Math.max(0, totalAmount - confirmedPaid);
    let calculatedStatus = invoice.status;
    if (invoice.status !== 'cancelled' && invoice.status !== 'draft') {
        if (outstanding <= 0.001) {
            calculatedStatus = 'paid';
        }
        else if (confirmedPaid > 0) {
            calculatedStatus = isPast(startOfDay(new Date(invoice.dueDate))) ? 'overdue' : 'partially_paid';
        }
        else if (isPast(startOfDay(new Date(invoice.dueDate)))) {
            calculatedStatus = 'overdue';
        }
    }
    return res.json({
        ...invoice,
        gstNumber: invoice.gstNumber || invoice.studio?.gstNumber || null,
        calculatedStatus,
        paidAmount: confirmedPaid,
        outstandingAmount: outstanding,
    });
}
export async function createInvoice(req, res) {
    const studioId = req.studioId;
    const data = createInvoiceSchema.parse(req.body);
    const [project, studio] = await Promise.all([
        prisma.project.findFirst({
            where: { id: data.projectId, studioId },
        }),
        prisma.studio.findUnique({
            where: { id: studioId },
            include: {
                studioSettings: {
                    where: { settingKey: 'gstNumber' },
                },
            },
        }),
    ]);
    if (!project) {
        return res.status(404).json({ error: 'Project not found in this studio' });
    }

    // Determine the GST number for this particular invoice (explicit override -> studio profile -> studio settings)
    let invoiceGstNumber = data.gstNumber ? String(data.gstNumber).trim() : null;
    if (!invoiceGstNumber && studio) {
        invoiceGstNumber = studio.gstNumber || null;
        if (!invoiceGstNumber && studio.studioSettings?.[0]?.settingValueJson) {
            try {
                invoiceGstNumber = JSON.parse(studio.studioSettings[0].settingValueJson);
            } catch {
                invoiceGstNumber = studio.studioSettings[0].settingValueJson;
            }
        }
    }

    // Calculate items subtotal
    let subtotal = 0;
    const itemsData = data.items.map((item) => {
        const lineTotal = item.quantity * item.unitPrice;
        subtotal += lineTotal;
        return {
            description: item.description,
            quantity: item.quantity,
            unitPrice: new Prisma.Decimal(item.unitPrice),
            lineTotal: new Prisma.Decimal(lineTotal),
        };
    });
    const totalAmount = subtotal - data.discountAmount + data.taxAmount;
    // Auto-generate invoice number if not provided, e.g. INV-2026-004
    let invoiceNumber = data.invoiceNumber?.trim();
    if (!invoiceNumber) {
        const year = new Date().getFullYear();
        const count = await prisma.invoice.count({ where: { studioId } });
        invoiceNumber = `INV-${year}-${String(count + 1).padStart(3, '0')}`;
    }
    const existing = await prisma.invoice.findFirst({
        where: { studioId, invoiceNumber },
    });
    if (existing) {
        return res.status(400).json({ error: `Invoice number "${invoiceNumber}" is already in use.` });
    }
    const invoice = await prisma.invoice.create({
        data: {
            studioId,
            projectId: data.projectId,
            invoiceNumber,
            gstNumber: invoiceGstNumber,
            issueDate: data.issueDate ? new Date(data.issueDate) : new Date(),
            dueDate: new Date(data.dueDate),
            subtotal: new Prisma.Decimal(subtotal),
            discountAmount: new Prisma.Decimal(data.discountAmount),
            taxAmount: new Prisma.Decimal(data.taxAmount),
            totalAmount: new Prisma.Decimal(totalAmount),
            status: data.status,
            notes: data.notes || null,
            createdBy: req.user?.name,
            invoiceItems: {
                create: itemsData,
            },
        },
        include: {
            studio: true,
            invoiceItems: true,
            project: { include: { client: true } },
        },
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'INVOICE_CREATED',
        entityType: 'Invoice',
        entityId: invoice.id,
        after: { invoiceNumber: invoice.invoiceNumber, totalAmount },
    });
    appCache.invalidate(`invoices:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    appCache.invalidate(`clients:${studioId}`);
    appCache.invalidate(`projects:${studioId}`);
    return res.status(201).json(invoice);
}
export async function recordClientPayment(req, res) {
    const studioId = req.studioId;
    const data = recordPaymentSchema.parse(req.body);
    const project = await prisma.project.findFirst({
        where: { id: data.projectId, studioId },
    });
    if (!project) {
        return res.status(404).json({ error: 'Project not found' });
    }
    let invoice = null;
    if (data.invoiceId) {
        invoice = await prisma.invoice.findFirst({
            where: { id: data.invoiceId, studioId },
            include: {
                clientPayments: { where: { status: 'confirmed' } },
            },
        });
        if (!invoice) {
            return res.status(404).json({ error: 'Invoice not found in this studio' });
        }
    }
    const payment = await prisma.$transaction(async (tx) => {
        // 1. Create immutable client payment record
        const newPayment = await tx.clientPayment.create({
            data: {
                studioId,
                projectId: data.projectId,
                invoiceId: data.invoiceId || null,
                amount: new Prisma.Decimal(data.amount),
                currency: 'INR',
                paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
                paymentMethod: data.paymentMethod,
                transactionReference: data.transactionReference || null,
                status: 'confirmed',
                receivedBy: req.user?.name,
                notes: data.notes || null,
            },
        });
        // 2. If attached to an invoice, recompute invoice status
        if (invoice) {
            const priorPaid = invoice.clientPayments.reduce((sum, p) => sum + Number(p.amount), 0);
            const newTotalPaid = priorPaid + data.amount;
            const invTotal = Number(invoice.totalAmount);
            let newStatus = invoice.status;
            if (newTotalPaid >= invTotal) {
                newStatus = 'paid';
            }
            else if (newTotalPaid > 0) {
                newStatus = 'partially_paid';
            }
            await tx.invoice.update({
                where: { id: invoice.id },
                data: { status: newStatus },
            });
        }
        return newPayment;
    }, {
        maxWait: 15000,
        timeout: 30000,
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'PAYMENT_RECORDED',
        entityType: 'ClientPayment',
        entityId: payment.id,
        after: {
            amount: data.amount,
            method: data.paymentMethod,
            reference: data.transactionReference,
            invoiceId: data.invoiceId,
        },
    });
    appCache.invalidate(`invoices:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    appCache.invalidate(`clients:${studioId}`);
    appCache.invalidate(`projects:${studioId}`);
    return res.status(201).json(payment);
}
export async function reverseClientPayment(req, res) {
    const studioId = req.studioId;
    const data = reversePaymentSchema.parse(req.body);
    const payment = await prisma.clientPayment.findFirst({
        where: { id: data.paymentId, studioId },
        include: { invoice: true },
    });
    if (!payment) {
        return res.status(404).json({ error: 'Payment not found in this studio' });
    }
    if (payment.status !== 'confirmed') {
        return res.status(400).json({ error: `Cannot reverse payment in status "${payment.status}"` });
    }
    const updatedPayment = await prisma.$transaction(async (tx) => {
        // 1. Mark payment as reversed with reason
        const reversed = await tx.clientPayment.update({
            where: { id: payment.id },
            data: {
                status: 'reversed',
                reversalReason: data.reason,
            },
        });
        // 2. If invoice was linked, recompute its status
        if (payment.invoiceId) {
            const allConfirmed = await tx.clientPayment.findMany({
                where: {
                    invoiceId: payment.invoiceId,
                    status: 'confirmed',
                },
            });
            const totalPaid = allConfirmed.reduce((sum, p) => sum + Number(p.amount), 0);
            const inv = await tx.invoice.findUnique({ where: { id: payment.invoiceId } });
            if (inv) {
                const invTotal = Number(inv.totalAmount);
                let newStatus = 'sent';
                if (totalPaid >= invTotal) {
                    newStatus = 'paid';
                }
                else if (totalPaid > 0) {
                    newStatus = 'partially_paid';
                }
                else if (isPast(startOfDay(new Date(inv.dueDate)))) {
                    newStatus = 'overdue';
                }
                await tx.invoice.update({
                    where: { id: inv.id },
                    data: { status: newStatus },
                });
            }
        }
        return reversed;
    }, {
        maxWait: 15000,
        timeout: 30000,
    });
    await logAudit({
        studioId,
        actorUserId: req.user?.id,
        action: 'PAYMENT_REVERSED',
        entityType: 'ClientPayment',
        entityId: payment.id,
        before: { status: payment.status, amount: payment.amount },
        after: { status: 'reversed', reason: data.reason },
    });
    appCache.invalidate(`invoices:${studioId}`);
    appCache.invalidate(`dashboard:${studioId}`);
    appCache.invalidate(`clients:${studioId}`);
    appCache.invalidate(`projects:${studioId}`);
    return res.json({
        message: 'Payment reversed and invoice status recalculated',
        payment: updatedPayment,
    });
}
