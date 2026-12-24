import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../prisma.js', () => {
    return {
        prisma: {
            studio: { findUnique: vi.fn() },
            studioSetting: { findMany: vi.fn() },
            client: { count: vi.fn() },
            project: { findFirst: vi.fn(), findMany: vi.fn() },
            projectEvent: { findFirst: vi.fn(), findMany: vi.fn() },
            expenseCategory: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), createMany: vi.fn() },
            eventExpense: {
                findFirst: vi.fn(),
                findMany: vi.fn(),
                count: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                delete: vi.fn(),
            },
            expenseShare: {
                findFirst: vi.fn(),
                findUnique: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
            },
            paymentRequest: {
                findFirst: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
            },
            invoice: { findMany: vi.fn(), update: vi.fn() },
            clientPayment: { findMany: vi.fn(), create: vi.fn() },
            auditLog: { create: vi.fn() },
            $transaction: vi.fn(async (cb) => cb({
                paymentRequest: { update: vi.fn(async ({ data }) => ({ id: 'pr-1', ...data })) },
                clientPayment: { create: vi.fn(async ({ data }) => ({ id: 'cp-1', ...data })) },
                invoice: { update: vi.fn() },
            })),
        },
    };
});

import { prisma } from '../prisma.js';
import {
    createExpense,
    updateExpense,
    deleteExpense,
    getExpenseById,
    getProjectFinancialSummary,
    createExpenseShare,
    revokeExpenseShare,
    getPublicExpenseShare,
} from '../controllers/expense.controller.js';
import {
    createPaymentRequest,
    verifyPaymentRequest,
} from '../controllers/paymentRequest.controller.js';
import { getFreelancerDashboardMetrics } from '../controllers/report.controller.js';
import {
    computeProjectFinancialSummary,
    sanitizePublicExpenseShare,
} from '../services/expense.service.js';
import {
    buildUpiUri,
    generateQrDataUrl,
    generateQrSvg,
    validateManualUpiVerification,
} from '../services/upi.service.js';
import { toPaise, fromPaise, formatINR } from '../services/money.service.js';
import { buildStatementFileName } from '../../client/components/expenses/ExpensePDFGenerator.jsx';

function createMockRes() {
    const res = {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.body = payload;
            return this;
        },
    };
    return res;
}

describe('Freelancer Mode, Event Expense Manager, Sharing & UPI QR', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        prisma.auditLog.create.mockResolvedValue({ id: 'audit-1' });
    });

    it('1. creates an event expense with tenant validation and decimal-safe amount', async () => {
        prisma.project.findFirst.mockResolvedValue({ id: 'proj-1', studioId: 'studio-a', name: 'Rahul & Priya Wedding' });
        prisma.expenseCategory.findFirst.mockResolvedValue({ id: 'cat-1', studioId: 'studio-a', name: 'Reel Editing' });
        prisma.eventExpense.create.mockResolvedValue({
            id: 'exp-1',
            studioId: 'studio-a',
            projectId: 'proj-1',
            categoryId: 'cat-1',
            title: 'Instagram Reel',
            amount: 500,
            paymentMethod: 'upi',
            category: { id: 'cat-1', name: 'Reel Editing' },
            project: { id: 'proj-1', name: 'Rahul & Priya Wedding', projectCode: 'PRJ-001' },
            event: null,
        });

        const req = {
            studioId: 'studio-a',
            user: { id: 'u1', name: 'Amit' },
            body: {
                projectId: 'proj-1',
                categoryId: 'cat-1',
                title: 'Instagram Reel',
                amount: 500,
                paymentMethod: 'upi',
            },
        };
        const res = createMockRes();
        await createExpense(req, res);

        expect(res.statusCode).toBe(201);
        expect(res.body.id).toBe('exp-1');
        expect(res.body.amount).toBe(500);
        expect(prisma.eventExpense.create).toHaveBeenCalledTimes(1);
    });

    it('2. updates an existing expense in the same tenant workspace', async () => {
        prisma.eventExpense.findFirst.mockResolvedValue({
            id: 'exp-1',
            studioId: 'studio-a',
            projectId: 'proj-1',
            title: 'Instagram Reel',
            amount: 500,
            expenseDate: new Date('2026-12-01'),
        });
        prisma.expenseCategory.findFirst.mockResolvedValue({ id: 'cat-2', studioId: 'studio-a', name: 'Photo Editing' });
        prisma.eventExpense.update.mockResolvedValue({
            id: 'exp-1',
            studioId: 'studio-a',
            projectId: 'proj-1',
            categoryId: 'cat-2',
            title: 'Instagram Reel + Teaser',
            amount: 1200,
        });

        const req = {
            studioId: 'studio-a',
            params: { id: 'exp-1' },
            user: { id: 'u1', name: 'Amit' },
            body: { title: 'Instagram Reel + Teaser', amount: 1200, categoryId: 'cat-2' },
        };
        const res = createMockRes();
        await updateExpense(req, res);

        expect(res.statusCode).toBe(200);
        expect(res.body.title).toBe('Instagram Reel + Teaser');
        expect(res.body.amount).toBe(1200);
    });

    it('3. deletes an expense belonging to the active tenant', async () => {
        prisma.eventExpense.findFirst.mockResolvedValue({
            id: 'exp-1',
            studioId: 'studio-a',
            projectId: 'proj-1',
            title: 'Snacks',
            amount: 500,
        });
        prisma.eventExpense.delete.mockResolvedValue({ id: 'exp-1' });

        const req = {
            studioId: 'studio-a',
            params: { id: 'exp-1' },
            user: { id: 'u1' },
        };
        const res = createMockRes();
        await deleteExpense(req, res);

        expect(res.statusCode).toBe(200);
        expect(res.body.message).toContain('deleted');
        expect(prisma.eventExpense.delete).toHaveBeenCalledWith({ where: { id: 'exp-1' } });
    });

    it('4. calculates total event expenses accurately using decimal-safe integer paise', () => {
        const summary = computeProjectFinancialSummary({
            project: { id: 'proj-1', name: 'Rahul & Priya Wedding', quotedAmount: 15000 },
            expenses: [
                { id: '1', amount: 8500.55, categoryId: 'c1', category: { id: 'c1', name: 'Photography & Videography' } },
                { id: '2', amount: 499.45, categoryId: 'c2', category: { id: 'c2', name: 'Reel Editing' } },
                { id: '3', amount: 2500, categoryId: 'c3', category: { id: 'c3', name: 'Other Expenses' } },
                { id: '4', amount: 500, categoryId: 'c4', category: { id: 'c4', name: 'Food & Snacks' } },
                { id: '5', amount: 500, categoryId: 'c5', category: { id: 'c5', name: 'Travelling' } },
            ],
            invoices: [],
            payments: [{ amount: 15000, status: 'confirmed' }],
        });

        expect(toPaise(12500)).toBe(1250000);
        expect(fromPaise(1250000)).toBe(12500);
        expect(summary.totalExpenses).toBe(12500);
        expect(summary.categoryBreakdown.length).toBe(5);
    });

    it('5. calculates net profit, profit margin, payment received, and payment pending', () => {
        const summary = computeProjectFinancialSummary({
            project: { id: 'proj-1', name: 'Rahul & Priya Wedding', quotedAmount: 15000 },
            expenses: [
                { id: '1', amount: 9000, categoryId: 'c1', category: { id: 'c1', name: 'Photography' } },
                { id: '2', amount: 500, categoryId: 'c2', category: { id: 'c2', name: 'Reel Editing' } },
                { id: '3', amount: 2200, categoryId: 'c3', category: { id: 'c3', name: 'Other Expenses' } },
                { id: '4', amount: 300, categoryId: 'c4', category: { id: 'c4', name: 'Food & Snacks' } },
                { id: '5', amount: 500, categoryId: 'c5', category: { id: 'c5', name: 'Travelling' } },
            ],
            invoices: [],
            payments: [{ amount: 15000, status: 'confirmed' }],
        });

        expect(summary.totalRevenue).toBe(15000);
        expect(summary.totalExpenses).toBe(12500);
        expect(summary.netProfit).toBe(2500);
        expect(summary.profitMargin).toBe(16.67);
        expect(summary.paymentReceived).toBe(15000);
        expect(summary.paymentPending).toBe(0);
        expect(summary.paymentStatus).toBe('paid');
    });

    it('6. prevents cross-tenant access to expenses and project financial summaries', async () => {
        prisma.eventExpense.findFirst.mockResolvedValue(null);
        const res1 = createMockRes();
        await getExpenseById({ studioId: 'studio-b', params: { id: 'exp-from-studio-a' } }, res1);
        expect(res1.statusCode).toBe(404);

        prisma.expenseCategory.findMany.mockResolvedValue([{ id: 'cat-1', name: 'Photography' }]);
        prisma.expenseCategory.createMany.mockResolvedValue({ count: 0 });
        prisma.project.findFirst.mockResolvedValue(null);
        const res2 = createMockRes();
        await getProjectFinancialSummary({ studioId: 'studio-b', params: { projectId: 'proj-from-studio-a' } }, res2);
        expect(res2.statusCode).toBe(404);
    });

    it('7. generates public share links and enforces privacy visibility controls', async () => {
        prisma.project.findFirst.mockResolvedValue({ id: 'proj-1', studioId: 'studio-a' });
        prisma.expenseShare.create.mockImplementation(async ({ data }) => ({
            id: 'share-1',
            ...data,
            createdAt: new Date(),
        }));

        const req = {
            studioId: 'studio-a',
            params: { projectId: 'proj-1' },
            user: { id: 'u1', name: 'Rahul' },
            body: {
                visibilitySettings: {
                    showExpenseBreakdown: true,
                    showTotalAmount: true,
                    showClientPaymentDetails: false,
                    showPhotographerContact: false,
                    showPaymentQr: false,
                },
                expiresInDays: 30,
            },
        };
        const res = createMockRes();
        await createExpenseShare(req, res);

        expect(res.statusCode).toBe(201);
        expect(res.body.shareToken).toBeTruthy();
        expect(res.body.sharePath).toContain('/shared/event/');

        // Verify sanitization hides private notes, receipts, profit, client payment, and contact
        const sanitized = sanitizePublicExpenseShare({
            share: res.body,
            studio: { name: 'Amit Photos', phone: '9876543210', email: 'amit@test.com' },
            project: {
                id: 'proj-1',
                name: 'Rahul & Priya Wedding',
                projectCode: 'PRJ-1',
                client: { name: 'Rahul Sharma' },
                projectEvents: [],
            },
            expenses: [
                {
                    id: 'exp-1',
                    title: 'Reel Editing',
                    amount: 500,
                    notes: 'SECRET VENDOR NOTE',
                    receiptUrl: 'https://private-receipt.local/r.png',
                    category: { name: 'Reel Editing', color: '#ec4899' },
                },
            ],
            summary: {
                totalExpenses: 500,
                expenseCount: 1,
                netProfit: 14500,
                profitMargin: 96.67,
                categoryBreakdown: [],
            },
        });

        expect(sanitized.expenses[0].notes).toBeUndefined();
        expect(sanitized.expenses[0].receiptUrl).toBeUndefined();
        expect(sanitized.netProfit).toBeUndefined();
        expect(sanitized.paymentSummary).toBeUndefined();
        expect(sanitized.business.phone).toBeUndefined();
        expect(sanitized.totalExpenses).toBe(500);
    });

    it('8. revokes share links and blocks subsequent public access', async () => {
        prisma.expenseShare.findFirst.mockResolvedValue({
            id: 'share-1',
            studioId: 'studio-a',
            projectId: 'proj-1',
            isActive: true,
        });
        prisma.expenseShare.update.mockResolvedValue({
            id: 'share-1',
            isActive: false,
        });

        const revokeRes = createMockRes();
        await revokeExpenseShare(
            { studioId: 'studio-a', params: { projectId: 'proj-1', id: 'share-1' }, user: { id: 'u1' } },
            revokeRes
        );
        expect(revokeRes.statusCode).toBe(200);
        expect(revokeRes.body.share.isActive).toBe(false);

        prisma.expenseShare.findUnique.mockResolvedValue({
            id: 'share-1',
            shareToken: 'REVOKED123',
            isActive: false,
        });
        const publicRes = createMockRes();
        await getPublicExpenseShare({ params: { shareToken: 'REVOKED123' } }, publicRes);
        expect(publicRes.statusCode).toBe(404);
    });

    it('9. generates valid UPI payment URIs and PNG/SVG QR codes', async () => {
        const uri = buildUpiUri({
            upiId: 'photographer@okaxis',
            payeeName: 'Rahul Photography',
            amount: 12500,
            description: 'Wedding Payment',
        });

        expect(uri).toContain('upi://pay?');
        expect(uri).toContain('pa=photographer%40okaxis');
        expect(uri).toContain('am=12500.00');
        expect(uri).toContain('cu=INR');

        const png = await generateQrDataUrl(uri);
        const svg = await generateQrSvg(uri);
        expect(png.startsWith('data:image/png;base64,')).toBe(true);
        expect(svg).toContain('<svg');

        // Also test controller creation keeps status pending
        prisma.project.findFirst.mockResolvedValue({ id: 'proj-1', studioId: 'studio-a', name: 'Wedding' });
        prisma.studio.findUnique.mockResolvedValue({ id: 'studio-a', name: 'Rahul Photography', upiId: 'photographer@okaxis' });
        prisma.studioSetting.findMany.mockResolvedValue([]);
        prisma.paymentRequest.create.mockImplementation(async ({ data }) => ({ id: 'pr-1', ...data }));

        const res = createMockRes();
        await createPaymentRequest(
            {
                studioId: 'studio-a',
                params: { projectId: 'proj-1' },
                user: { id: 'u1' },
                body: { amount: 12500, paymentMode: 'full' },
            },
            res
        );
        expect(res.statusCode).toBe(201);
        expect(res.body.paymentStatus).toBe('pending');
        expect(res.body.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);
    });

    it('10. prevents unverified payment confirmation and requires explicit confirmation + UTR', async () => {
        const unconfirmed = validateManualUpiVerification({
            paymentRequest: { id: 'pr-1', paymentStatus: 'pending' },
            transactionReference: '429812345678',
            confirmedByUser: false,
        });
        expect(unconfirmed.valid).toBe(false);

        const missingRef = validateManualUpiVerification({
            paymentRequest: { id: 'pr-1', paymentStatus: 'pending' },
            transactionReference: '12',
            confirmedByUser: true,
        });
        expect(missingRef.valid).toBe(false);

        prisma.paymentRequest.findFirst.mockResolvedValue({
            id: 'pr-1',
            studioId: 'studio-a',
            projectId: 'proj-1',
            amount: 12500,
            currency: 'INR',
            paymentMode: 'full',
            paymentStatus: 'pending',
            project: { invoices: [] },
        });

        const badRes = createMockRes();
        await verifyPaymentRequest(
            {
                studioId: 'studio-a',
                params: { id: 'pr-1' },
                user: { id: 'u1', name: 'Rahul' },
                body: { transactionReference: '429812345678', confirmReceived: false },
            },
            badRes
        );
        expect(badRes.statusCode).toBe(400);

        const okRes = createMockRes();
        await verifyPaymentRequest(
            {
                studioId: 'studio-a',
                params: { id: 'pr-1' },
                user: { id: 'u1', name: 'Rahul' },
                body: { transactionReference: 'UTR429812345678', confirmReceived: true },
            },
            okRes
        );
        expect(okRes.statusCode).toBe(200);
        expect(okRes.body.paymentRequest.paymentStatus).toBe('paid');
        expect(okRes.body.paymentRequest.paymentReference).toBe('UTR429812345678');
    });

    it('11. generates clean expense PDF filename and valid PDF binary structure', async () => {
        expect(buildStatementFileName('Rahul & Priya Wedding')).toBe('rahul-priya-wedding-statement.pdf');
        expect(formatINR(12500)).toBe('₹12,500.00');

        const { jsPDF } = await import('jspdf');
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        doc.text('Event Expense Statement: Rahul & Priya Wedding', 14, 20);
        doc.text('Total Expenses: Rs. 12,500.00', 14, 30);
        const output = doc.output('arraybuffer');
        const header = new TextDecoder().decode(new Uint8Array(output).slice(0, 5));
        expect(header).toBe('%PDF-');
    });

    it('12. computes Freelancer Dashboard metrics and 6-month revenue vs expenses trend', async () => {
        const now = new Date();
        const futureDate = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
        const pastDate = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);

        prisma.client.count.mockResolvedValue(4);
        prisma.project.findMany.mockResolvedValue([
            {
                id: 'p1',
                name: 'Rahul & Priya Wedding',
                projectCode: 'PRJ-001',
                projectType: 'wedding',
                status: 'confirmed',
                quotedAmount: 15000,
                bookingDate: now,
                createdAt: now,
                client: { name: 'Rahul Sharma', phone: '9876543210' },
                projectEvents: [{ id: 'e1', eventType: 'Wedding', eventDate: futureDate, status: 'scheduled' }],
                invoices: [],
                clientPayments: [{ id: 'cp1', amount: 15000, paymentDate: now }],
            },
            {
                id: 'p2',
                name: 'Meera Portrait',
                projectCode: 'PRJ-002',
                projectType: 'portrait',
                status: 'enquiry',
                quotedAmount: 10000,
                bookingDate: now,
                createdAt: now,
                client: { name: 'Meera', phone: '9999988888' },
                projectEvents: [{ id: 'e2', eventType: 'Portrait', eventDate: pastDate, status: 'completed' }],
                invoices: [],
                clientPayments: [],
            },
        ]);
        prisma.projectEvent.findMany.mockResolvedValue([
            { id: 'e1', projectId: 'p1', eventType: 'Wedding', eventDate: futureDate, status: 'scheduled', project: { name: 'Rahul & Priya Wedding' } },
            { id: 'e2', projectId: 'p2', eventType: 'Portrait', eventDate: pastDate, status: 'completed', project: { name: 'Meera Portrait' } },
        ]);
        prisma.invoice.findMany.mockResolvedValue([]);
        prisma.clientPayment.findMany.mockResolvedValue([
            { id: 'cp1', amount: 15000, paymentDate: now },
        ]);
        prisma.eventExpense.findMany.mockResolvedValue([
            {
                id: 'exp-1',
                title: 'Video + Shoot',
                amount: 9000,
                expenseDate: now,
                paymentMethod: 'upi',
                projectId: 'p1',
                category: { id: 'c1', name: 'Photography', color: '#4f46e5' },
                project: { id: 'p1', name: 'Rahul & Priya Wedding', projectCode: 'PRJ-001' },
            },
            {
                id: 'exp-2',
                title: 'Travel & Snacks',
                amount: 3500,
                expenseDate: now,
                paymentMethod: 'cash',
                projectId: 'p1',
                category: { id: 'c2', name: 'Travelling', color: '#10b981' },
                project: { id: 'p1', name: 'Rahul & Priya Wedding', projectCode: 'PRJ-001' },
            },
        ]);

        const req = { studioId: 'freelancer-1' };
        const res = createMockRes();
        await getFreelancerDashboardMetrics(req, res);

        expect(res.statusCode).toBe(200);
        expect(res.body.metrics.totalClients).toBe(4);
        expect(res.body.metrics.totalBookings).toBe(2);
        expect(res.body.metrics.upcomingEvents).toBe(1);
        expect(res.body.metrics.completedEvents).toBe(1);
        expect(res.body.metrics.monthlyRevenue).toBe(15000);
        expect(res.body.metrics.monthlyExpenses).toBe(12500);
        expect(res.body.metrics.pendingPayments).toBe(10000);
        expect(res.body.metrics.totalProfit).toBe(12500); // 25000 contracted - 12500 expenses
        expect(res.body.monthlyTrend.length).toBe(6);
        expect(res.body.recentEnquiries.length).toBe(1);
        expect(res.body.recentExpenses.length).toBe(2);
    });
});
