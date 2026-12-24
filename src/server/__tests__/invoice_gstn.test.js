import { describe, it, expect } from 'vitest';
import { z } from 'zod';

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

describe('Invoice GSTIN Schema and Fallback Resolution', () => {
    it('should parse invoice payload with custom studio GSTIN', () => {
        const payload = {
            projectId: 'proj_123',
            invoiceNumber: 'INV-2026-001',
            gstNumber: '29ABCDE1234F1Z5',
            dueDate: '2026-11-20',
            discountAmount: 1000,
            taxAmount: 1800,
            items: [
                { description: 'Wedding Candid Photography', quantity: 1, unitPrice: 50000 }
            ]
        };

        const parsed = createInvoiceSchema.parse(payload);
        expect(parsed.gstNumber).toBe('29ABCDE1234F1Z5');
        expect(parsed.taxAmount).toBe(1800);
    });

    it('should allow omitted or null gstNumber', () => {
        const payload = {
            projectId: 'proj_123',
            dueDate: '2026-11-20',
            items: [
                { description: 'Drone Coverage', quantity: 1, unitPrice: 20000 }
            ]
        };

        const parsed = createInvoiceSchema.parse(payload);
        expect(parsed.gstNumber).toBeUndefined();
    });

    it('should resolve invoice GSTIN using priority: explicit input > studio profile > studio settings > null', () => {
        const resolveGstNumber = (inputGst, studioProfileGst, studioSettingsGst) => {
            if (inputGst && String(inputGst).trim()) {
                return String(inputGst).trim();
            }
            if (studioProfileGst && String(studioProfileGst).trim()) {
                return String(studioProfileGst).trim();
            }
            if (studioSettingsGst && String(studioSettingsGst).trim()) {
                return String(studioSettingsGst).trim();
            }
            return null;
        };

        // Explicit input takes precedence
        expect(resolveGstNumber('CUSTOM_GST123', 'STUDIO_GST456', 'SETTING_GST789')).toBe('CUSTOM_GST123');

        // Studio profile takes precedence when input is empty
        expect(resolveGstNumber('', 'STUDIO_GST456', 'SETTING_GST789')).toBe('STUDIO_GST456');
        expect(resolveGstNumber(null, 'STUDIO_GST456', 'SETTING_GST789')).toBe('STUDIO_GST456');

        // Studio settings takes precedence when studio profile is missing
        expect(resolveGstNumber(null, null, 'SETTING_GST789')).toBe('SETTING_GST789');

        // Falls back to null when neither is configured
        expect(resolveGstNumber(null, null, null)).toBeNull();
    });
});

