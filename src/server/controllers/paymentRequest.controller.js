import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma.js';
import { logAudit } from '../utils/auditLogger.js';
import { appCache } from '../utils/cache.js';
import { toPaise, fromPaise } from '../services/money.service.js';
import {
    isValidUpiId,
    buildUpiUri,
    generateQrDataUrl,
    validateManualUpiVerification,
} from '../services/upi.service.js';

const createPaymentRequestSchema = z.object({
    amount: z.union([z.number(), z.string().regex(/^\d+(\.\d{1,2})?$/).transform(Number)])
        .refine((val) => Number(val) > 0, { message: 'Payment request amount must be greater than zero' }),
    upiId: z.string().trim().optional(),
    payeeName: z.string().trim().optional(),
    description: z.string().trim().optional().nullable(),
    paymentMode: z.enum(['full', 'custom']).default('full'),
    notes: z.string().optional().nullable(),
});

const verifyPaymentRequestSchema = z.object({
    transactionReference: z.string().trim().min(4, 'Transaction reference / UTR (min 4 chars) is required'),
    confirmReceived: z.literal(true, {
        errorMap: () => ({ message: 'Explicit confirmation that UPI funds were received is required.' }),
    }),
    notes: z.string().optional().nullable(),
});

export async function getPaymentRequests(req, res) {
    const studioId = req.studioId;
    const { projectId, status } = req.query;
    const cacheKey = `payment-requests:${studioId}:${projectId || 'all'}:${status || 'all'}`;
    const cached = appCache.get(cacheKey);
    if (cached) {
        return res.json(cached);
    }

    const where = { studioId };
    if (projectId && projectId !== 'all') where.projectId = projectId;
    if (status && status !== 'all') where.paymentStatus = status;

    const requests = await prisma.paymentRequest.findMany({
        where,
        include: {
            project: {
                select: {
                    id: true,
                    name: true,
                    projectCode: true,
                    quotedAmount: true,
                    client: { select: { id: true, name: true, phone: true, email: true } },
                },
            },
        },
        orderBy: { createdAt: 'desc' },
    });

    const formatted = requests.map((pr) => {
        const amt = fromPaise(toPaise(pr.amount));
        let upiUri = null;
        try {
            upiUri = buildUpiUri({
                upiId: pr.upiId,
                payeeName: pr.payeeName,
                amount: amt,
                description: pr.description || `${pr.project?.name || 'Event'} Payment`,
            });
        } catch {
            upiUri = null;
        }
        return {
            ...pr,
            amount: amt,
            upiUri,
        };
    });

    appCache.set(cacheKey, formatted, 300);
    return res.json(formatted);
}

export async function createPaymentRequest(req, res) {
    try {
        const studioId = req.studioId;
        const { projectId } = req.params;
        const data = createPaymentRequestSchema.parse(req.body);

        const [project, studio, settings] = await Promise.all([
            prisma.project.findFirst({ where: { id: projectId, studioId } }),
            prisma.studio.findUnique({ where: { id: studioId } }),
            prisma.studioSetting.findMany({ where: { studioId } }),
        ]);

        if (!project) {
            return res.status(404).json({ error: 'Project not found in this workspace' });
        }

        const customMap = {};
        for (const s of settings) {
            try {
                customMap[s.settingKey] = JSON.parse(s.settingValueJson);
            } catch {
                customMap[s.settingKey] = s.settingValueJson;
            }
        }

        const effectiveUpiId = (data.upiId || studio?.upiId || customMap.upiId || '').trim();
        if (!isValidUpiId(effectiveUpiId)) {
            return res.status(400).json({
                error: 'Valid UPI ID (e.g. name@okaxis) is required. Please enter one or configure it in Settings.',
            });
        }

        const effectivePayeeName = (
            data.payeeName ||
            studio?.upiPayeeName ||
            customMap.upiPayeeName ||
            studio?.name ||
            'Photography Studio'
        ).trim();

        const effectiveDesc = (
            data.description ||
            customMap.upiDefaultDescription ||
            `${project.name} Payment`
        ).trim();

        const amountRounded = fromPaise(toPaise(data.amount));
        const upiUri = buildUpiUri({
            upiId: effectiveUpiId,
            payeeName: effectivePayeeName,
            amount: amountRounded,
            description: effectiveDesc,
        });
        const qrDataUrl = await generateQrDataUrl(upiUri);

        const request = await prisma.paymentRequest.create({
            data: {
                studioId,
                projectId,
                amount: new Prisma.Decimal(amountRounded.toFixed(2)),
                currency: 'INR',
                upiId: effectiveUpiId,
                payeeName: effectivePayeeName,
                description: effectiveDesc,
                paymentMode: data.paymentMode,
                paymentStatus: 'pending',
                notes: data.notes || null,
            },
            include: {
                project: {
                    select: {
                        id: true,
                        name: true,
                        projectCode: true,
                        client: { select: { id: true, name: true, phone: true } },
                    },
                },
            },
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'PAYMENT_REQUEST_CREATED',
            entityType: 'PaymentRequest',
            entityId: request.id,
            after: { projectId, amount: amountRounded, upiId: effectiveUpiId, paymentMode: data.paymentMode },
        });
        appCache.invalidateStudio(studioId);

        return res.status(201).json({
            ...request,
            amount: amountRounded,
            upiUri,
            qrDataUrl,
        });
    } catch (err) {
        if (err.name === 'ZodError') {
            return res.status(400).json({ error: err.errors?.[0]?.message || 'Validation failed' });
        }
        return res.status(500).json({ error: err.message || 'Failed to create payment request' });
    }
}

export async function getPaymentRequestById(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;

    const request = await prisma.paymentRequest.findFirst({
        where: { id, studioId },
        include: {
            project: {
                select: {
                    id: true,
                    name: true,
                    projectCode: true,
                    quotedAmount: true,
                    client: { select: { id: true, name: true, phone: true, email: true } },
                },
            },
        },
    });
    if (!request) {
        return res.status(404).json({ error: 'Payment request not found in this workspace' });
    }

    const amountNum = fromPaise(toPaise(request.amount));
    const upiUri = buildUpiUri({
        upiId: request.upiId,
        payeeName: request.payeeName,
        amount: amountNum,
        description: request.description || `${request.project?.name || 'Event'} Payment`,
    });
    const qrDataUrl = await generateQrDataUrl(upiUri);

    return res.json({
        ...request,
        amount: amountNum,
        upiUri,
        qrDataUrl,
    });
}

export async function verifyPaymentRequest(req, res) {
    try {
        const studioId = req.studioId;
        const { id } = req.params;
        const data = verifyPaymentRequestSchema.parse(req.body);

        const existing = await prisma.paymentRequest.findFirst({
            where: { id, studioId },
            include: {
                project: {
                    include: {
                        invoices: {
                            where: { status: { in: ['sent', 'partially_paid', 'overdue'] } },
                            include: { clientPayments: { where: { status: 'confirmed' } } },
                            orderBy: { dueDate: 'asc' },
                        },
                    },
                },
            },
        });

        const check = validateManualUpiVerification({
            paymentRequest: existing,
            transactionReference: data.transactionReference,
            confirmedByUser: data.confirmReceived,
        });

        if (!check.valid) {
            return res.status(existing ? 400 : 404).json({ error: check.error });
        }

        const amountNum = fromPaise(toPaise(existing.amount));

        const result = await prisma.$transaction(async (tx) => {
            const updatedReq = await tx.paymentRequest.update({
                where: { id: existing.id },
                data: {
                    paymentStatus: 'paid',
                    paymentReference: check.reference,
                    verifiedBy: req.user?.name || req.user?.email || 'Owner',
                    verifiedAt: new Date(),
                    notes: data.notes !== undefined ? data.notes : existing.notes,
                },
            });

            // Link payment to an open invoice on the project if present, otherwise record as direct project payment
            const openInvoice = existing.project?.invoices?.[0] || null;
            const payment = await tx.clientPayment.create({
                data: {
                    studioId,
                    projectId: existing.projectId,
                    invoiceId: openInvoice?.id || null,
                    amount: new Prisma.Decimal(amountNum.toFixed(2)),
                    currency: existing.currency || 'INR',
                    paymentDate: new Date(),
                    paymentMethod: 'upi',
                    transactionReference: check.reference,
                    status: 'confirmed',
                    receivedBy: req.user?.name || null,
                    notes: `Verified UPI payment request (${existing.paymentMode})`,
                },
            });

            if (openInvoice) {
                const priorPaise = openInvoice.clientPayments.reduce((sum, p) => sum + toPaise(p.amount), 0);
                const newPaidPaise = priorPaise + toPaise(amountNum);
                const invTotalPaise = toPaise(openInvoice.totalAmount);
                let newStatus = openInvoice.status;
                if (newPaidPaise >= invTotalPaise) newStatus = 'paid';
                else if (newPaidPaise > 0) newStatus = 'partially_paid';

                await tx.invoice.update({
                    where: { id: openInvoice.id },
                    data: { status: newStatus },
                });
            }

            return { updatedReq, payment };
        }, {
            maxWait: 15000,
            timeout: 30000,
        });

        await logAudit({
            studioId,
            actorUserId: req.user?.id,
            action: 'UPI_PAYMENT_VERIFIED',
            entityType: 'PaymentRequest',
            entityId: existing.id,
            after: {
                amount: amountNum,
                reference: check.reference,
                clientPaymentId: result.payment.id,
            },
        });
        appCache.invalidateStudio(studioId);

        return res.json({
            message: 'UPI payment verified and recorded to client ledger',
            paymentRequest: {
                ...result.updatedReq,
                amount: amountNum,
            },
            clientPayment: result.payment,
        });
    } catch (err) {
        if (err.name === 'ZodError') {
            return res.status(400).json({ error: err.errors?.[0]?.message || 'Validation failed' });
        }
        return res.status(500).json({ error: err.message || 'Failed to verify payment request' });
    }
}

export async function cancelPaymentRequest(req, res) {
    const studioId = req.studioId;
    const { id } = req.params;

    const existing = await prisma.paymentRequest.findFirst({ where: { id, studioId } });
    if (!existing) {
        return res.status(404).json({ error: 'Payment request not found in this workspace' });
    }
    if (existing.paymentStatus !== 'pending') {
        return res.status(400).json({ error: `Cannot cancel a payment request with status "${existing.paymentStatus}".` });
    }

    const updated = await prisma.paymentRequest.update({
        where: { id },
        data: { paymentStatus: 'cancelled' },
    });
    appCache.invalidateStudio(studioId);

    return res.json({
        ...updated,
        amount: fromPaise(toPaise(updated.amount)),
    });
}
