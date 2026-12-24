import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock prisma
vi.mock('../prisma.js', () => {
    return {
        prisma: {
            invoice: {
                findMany: vi.fn(),
            },
            project: {
                findMany: vi.fn(),
            },
            client: {
                findMany: vi.fn(),
            },
        },
    };
});

import { exportStudioData } from '../controllers/report.controller.js';
import { prisma } from '../prisma.js';

describe('Studio Data Export Controller', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('exports financial tax ledger in JSON format with correct headers and rows', async () => {
        const mockInvoices = [
            {
                id: 'inv-1',
                invoiceNumber: 'INV-2026-001',
                gstNumber: '27AABCS1429B1Z',
                issueDate: new Date('2026-05-10'),
                dueDate: new Date('2026-05-20'),
                subtotal: 50000,
                discountAmount: 2000,
                taxAmount: 8640,
                totalAmount: 56640,
                status: 'paid',
                notes: 'Wedding package full payment',
                project: {
                    projectCode: 'PRJ-001',
                    name: 'Raj & Simran Wedding',
                    client: {
                        name: 'Raj Malhotra',
                        phone: '+919876543210',
                        email: 'raj@example.com',
                        gstNumber: '27XYZPS1234A1Z',
                    },
                },
                clientPayments: [
                    {
                        amount: 56640,
                        paymentMethod: 'upi',
                        transactionReference: 'UPI-987654321',
                        paymentDate: new Date('2026-05-15'),
                    },
                ],
                studio: {
                    gstNumber: '27AABCS1429B1Z',
                },
            },
        ];

        prisma.invoice.findMany.mockResolvedValue(mockInvoices);

        const req = {
            studioId: 'studio-1',
            query: {
                type: 'financial',
                period: 'fy',
                year: '2026',
                format: 'json',
            },
        };

        const res = {
            json: vi.fn(),
            setHeader: vi.fn(),
            write: vi.fn(),
            end: vi.fn(),
            status: vi.fn().mockReturnThis(),
        };

        await exportStudioData(req, res);

        expect(res.json).toHaveBeenCalled();
        const payload = res.json.mock.calls[0][0];
        expect(payload.type).toBe('financial');
        expect(payload.count).toBe(1);
        expect(payload.headers).toContain('Invoice Number');
        expect(payload.headers).toContain('Studio GSTIN');
        expect(payload.headers).toContain('Client GSTIN');
        expect(payload.rows[0][0]).toBe('INV-2026-001');
        expect(payload.rows[0][3]).toBe('Raj Malhotra');
        expect(payload.rows[0][13]).toBe('56640.00'); // total
    });

    it('exports shoots register in JSON format with event breakdown', async () => {
        const mockProjects = [
            {
                id: 'prj-1',
                projectCode: 'PRJ-001',
                name: 'Ananya Fashion Portfolio',
                projectType: 'fashion',
                packageName: 'Full Day Studio',
                quotedAmount: 35000,
                status: 'completed',
                bookingDate: new Date('2026-06-01'),
                createdAt: new Date('2026-05-28'),
                client: {
                    name: 'Ananya Roy',
                    phone: '+919123456780',
                    email: 'ananya@example.com',
                },
                projectEvents: [
                    {
                        eventType: 'Studio Shoot',
                        eventDate: new Date('2026-06-05'),
                        venueName: 'Main Bay 1',
                        projectTeam: [
                            { staffProfile: { name: 'Vikram Roy' } },
                        ],
                    },
                ],
                invoices: [
                    {
                        totalAmount: 35000,
                        clientPayments: [{ amount: 35000 }],
                    },
                ],
            },
        ];

        prisma.project.findMany.mockResolvedValue(mockProjects);

        const req = {
            studioId: 'studio-1',
            query: {
                type: 'shoots',
                period: 'month',
                month: '6',
                year: '2026',
                format: 'json',
            },
        };

        const res = {
            json: vi.fn(),
            setHeader: vi.fn(),
            write: vi.fn(),
            end: vi.fn(),
            status: vi.fn().mockReturnThis(),
        };

        await exportStudioData(req, res);

        expect(res.json).toHaveBeenCalled();
        const payload = res.json.mock.calls[0][0];
        expect(payload.type).toBe('shoots');
        expect(payload.count).toBe(1);
        expect(payload.rows[0][0]).toBe('PRJ-001');
        expect(payload.rows[0][1]).toBe('Ananya Fashion Portfolio');
        expect(payload.rows[0][14]).toContain('Vikram Roy'); // crew
    });

    it('exports clients register in CSV format with UTF-8 BOM', async () => {
        const mockClients = [
            {
                id: 'cl-1',
                clientCode: 'CL-001',
                name: 'Karan Sharma',
                phone: '+919988776655',
                email: 'karan@example.com',
                address: 'Koregaon Park, Pune',
                gstNumber: '27AABCK1234B1Z',
                clientType: 'direct',
                status: 'active',
                preferredContact: 'phone',
                createdAt: new Date('2026-01-15'),
                notes: 'High value client',
                projects: [
                    {
                        invoices: [
                            {
                                totalAmount: 75000,
                                clientPayments: [{ amount: 75000 }],
                            },
                        ],
                    },
                ],
            },
        ];

        prisma.client.findMany.mockResolvedValue(mockClients);

        const req = {
            studioId: 'studio-1',
            query: {
                type: 'clients',
                period: 'all',
                format: 'csv',
            },
        };

        const writtenChunks = [];
        const res = {
            setHeader: vi.fn(),
            write: vi.fn((chunk) => writtenChunks.push(chunk)),
            end: vi.fn(),
            status: vi.fn().mockReturnThis(),
            json: vi.fn(),
        };

        await exportStudioData(req, res);

        expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv; charset=utf-8');
        expect(res.write).toHaveBeenCalledWith('\uFEFF'); // UTF-8 BOM for Excel
        expect(res.end).toHaveBeenCalled();
        const csvContent = writtenChunks.join('');
        expect(csvContent).toContain('Client Code');
        expect(csvContent).toContain('CL-001');
        expect(csvContent).toContain('Karan Sharma');
    });
});

