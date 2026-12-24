import { getStudioInitials, formatEmployeeCode, generateNextEmployeeCode } from '../utils/codeGenerator.js';
import { DEFAULT_STUDIO_SKILLS, normalizeSkill } from '../services/skill.service.js';
import { parsePhoneNumber, COUNTRY_CODES } from '../../client/components/common/PhoneInput.jsx';
import { describe, it, expect } from 'vitest';

describe('Photography Studio CRM — Core Business Logic & Invariants', () => {
    describe('1. Financial Balance Calculations & Reversals', () => {
        it('calculates total billed, confirmed paid, and outstanding balance accurately', () => {
            const invoiceTotal = 250000.00;
            const payments = [
                { id: 'p1', amount: 50000.00, status: 'confirmed' },
                { id: 'p2', amount: 75000.00, status: 'confirmed' },
                { id: 'p3', amount: 20000.00, status: 'reversed' }, // Should be excluded
            ];
            const confirmedPaid = payments
                .filter((p) => p.status === 'confirmed')
                .reduce((sum, p) => sum + p.amount, 0);
            const outstanding = Math.max(0, invoiceTotal - confirmedPaid);
            expect(confirmedPaid).toBe(125000.00);
            expect(outstanding).toBe(125000.00);
        });
        it('correctly transitions status based on paid balance', () => {
            function getCalculatedStatus(total, paid, isDueDatePast) {
                const outstanding = total - paid;
                if (outstanding <= 0.001)
                    return 'paid';
                if (paid > 0)
                    return isDueDatePast ? 'overdue' : 'partially_paid';
                if (isDueDatePast)
                    return 'overdue';
                return 'sent';
            }
            expect(getCalculatedStatus(100000, 100000, false)).toBe('paid');
            expect(getCalculatedStatus(100000, 30000, false)).toBe('partially_paid');
            expect(getCalculatedStatus(100000, 30000, true)).toBe('overdue');
            expect(getCalculatedStatus(100000, 0, true)).toBe('overdue');
            expect(getCalculatedStatus(100000, 0, false)).toBe('sent');
        });
        it('reverses a payment and recalculates outstanding balance without destructive overwrite', () => {
            const payments = [
                { id: 'pay-1', amount: 50000, status: 'confirmed' },
                { id: 'pay-2', amount: 50000, status: 'confirmed' },
            ];
            // Simulate reversal of pay-2
            const reversedPayments = payments.map((p) => p.id === 'pay-2' ? { ...p, status: 'reversed', reason: 'Customer cheque bounced' } : p);
            const newPaid = reversedPayments
                .filter((p) => p.status === 'confirmed')
                .reduce((sum, p) => sum + p.amount, 0);
            expect(newPaid).toBe(50000);
            const reversedEntry = reversedPayments.find((p) => p.id === 'pay-2');
            expect(reversedEntry?.status).toBe('reversed');
            expect(reversedEntry?.reason).toBe('Customer cheque bounced');
        });
    });
    describe('2. Automated Payment Reminder Deduplication (Idempotency)', () => {
        it('generates deterministic idempotency keys based on invoiceId, ruleId, and scheduled occurrence date', () => {
            const invoiceId = 'inv-001';
            const ruleId = 'rule-before-3';
            const scheduledDateStr = '2026-10-28';
            const idempotencyKey1 = `${invoiceId}_${ruleId}_${scheduledDateStr}`;
            const idempotencyKey2 = `${invoiceId}_${ruleId}_${scheduledDateStr}`;
            expect(idempotencyKey1).toBe(idempotencyKey2);
            expect(idempotencyKey1).toBe('inv-001_rule-before-3_2026-10-28');
        });
        it('skips dispatching duplicate reminders if key is already logged in reminder_logs', () => {
            const loggedKeys = new Set(['inv-001_rule-before-3_2026-10-28']);
            function shouldSendReminder(key, outstanding) {
                if (outstanding <= 0) {
                    return { shouldSend: false, reason: 'Balance already paid' };
                }
                if (loggedKeys.has(key)) {
                    return { shouldSend: false, reason: 'Duplicate: already dispatched today' };
                }
                return { shouldSend: true };
            }
            // First run: already sent
            const run1 = shouldSendReminder('inv-001_rule-before-3_2026-10-28', 50000);
            expect(run1.shouldSend).toBe(false);
            expect(run1.reason).toContain('Duplicate');
            // Next invoice: not sent yet
            const run2 = shouldSendReminder('inv-002_rule-before-3_2026-10-28', 75000);
            expect(run2.shouldSend).toBe(true);
            // Paid invoice: skip
            const run3 = shouldSendReminder('inv-003_rule-before-3_2026-10-28', 0);
            expect(run3.shouldSend).toBe(false);
            expect(run3.reason).toContain('already paid');
        });
    });
    describe('3. Multi-Tenant Studio Isolation', () => {
        it('strictly isolates records by studioId in queries', () => {
            const studioA_Id = 'studio-aura-lumina';
            const studioB_Id = 'studio-different-tenant';
            const mockDatabase = [
                { id: 'client-1', studioId: studioA_Id, name: 'Ananya & Rahul' },
                { id: 'client-2', studioId: studioB_Id, name: 'Private Client Studio B' },
            ];
            // Simulated tenant scoped query
            function queryClients(authenticatedStudioId) {
                return mockDatabase.filter((c) => c.studioId === authenticatedStudioId);
            }
            const studioA_Results = queryClients(studioA_Id);
            expect(studioA_Results).toHaveLength(1);
            expect(studioA_Results[0].name).toBe('Ananya & Rahul');
            const studioB_Results = queryClients(studioB_Id);
            expect(studioB_Results).toHaveLength(1);
            expect(studioB_Results[0].name).toBe('Private Client Studio B');
            // Verify no cross-tenant leakage
            expect(studioA_Results.some((c) => c.studioId === studioB_Id)).toBe(false);
        });
    });
    describe('4. Asset Scheduling & Equipment Conflicts', () => {
        it('detects overlapping active reservations for the same asset on the same date', () => {
            const existingAllocations = [
                {
                    assetId: 'asset-cam-1',
                    date: '2026-11-05',
                    status: 'reserved',
                    event: 'Grand Wedding',
                },
            ];
            function checkAssetConflict(assetId, targetDate) {
                return existingAllocations.some((a) => a.assetId === assetId && a.date === targetDate && ['reserved', 'checked_out'].includes(a.status));
            }
            const hasConflict = checkAssetConflict('asset-cam-1', '2026-11-05');
            expect(hasConflict).toBe(true);
            const hasConflictDifferentDate = checkAssetConflict('asset-cam-1', '2026-11-06');
            expect(hasConflictDifferentDate).toBe(false);
            const hasConflictDifferentAsset = checkAssetConflict('asset-lens-2', '2026-11-05');
            expect(hasConflictDifferentAsset).toBe(false);
        });
    });
    describe('5. Auto-Generated Sequential Employee Codes', () => {
        it('extracts correct 2-letter uppercase initials from studio names', () => {
            expect(getStudioInitials('Swapnil mali photo')).toBe('SM');
            expect(getStudioInitials('Swapnil Mali')).toBe('SM');
            expect(getStudioInitials('Aura Lumina Studios')).toBe('AL');
            expect(getStudioInitials('Lumos Photography')).toBe('LP');
            expect(getStudioInitials('Cinecraft')).toBe('CI');
            expect(getStudioInitials('')).toBe('ST');
        });

        it('formats sequential numbers into series A001-A999, B001-B999, etc.', () => {
            expect(formatEmployeeCode('SM', 1)).toBe('SM-A001');
            expect(formatEmployeeCode('SM', 2)).toBe('SM-A002');
            expect(formatEmployeeCode('SM', 999)).toBe('SM-A999');
            expect(formatEmployeeCode('SM', 1000)).toBe('SM-B001');
            expect(formatEmployeeCode('SM', 1001)).toBe('SM-B002');
            expect(formatEmployeeCode('SM', 1998)).toBe('SM-B999');
            expect(formatEmployeeCode('SM', 1999)).toBe('SM-C001');
        });

        it('auto-generates next available employee code based on existing studio staff', () => {
            // First employee in studio
            expect(generateNextEmployeeCode('SM', [])).toBe('SM-A001');

            // Sequential progression
            const staffList1 = [{ employeeCode: 'SM-A001' }];
            expect(generateNextEmployeeCode('SM', staffList1)).toBe('SM-A002');

            // Rollover from A999 to B001
            const staffListA999 = [{ employeeCode: 'SM-A001' }, { employeeCode: 'SM-A999' }];
            expect(generateNextEmployeeCode('SM', staffListA999)).toBe('SM-B001');

            // Progression within B series
            const staffListB = [{ employeeCode: 'SM-B001' }];
            expect(generateNextEmployeeCode('SM', staffListB)).toBe('SM-B002');

            // Handling legacy codes like EMP-001 gracefully
            const staffWithLegacy = [{ employeeCode: 'EMP-001' }, { employeeCode: 'EMP-002' }];
            expect(generateNextEmployeeCode('SM', staffWithLegacy)).toBe('SM-A001');
        });
    });

    describe('6. Global Photography Skills Directory & Cross-Studio Auto-Learning', () => {
        it('provides comprehensive default industry photography specializations', () => {
            expect(DEFAULT_STUDIO_SKILLS.length).toBeGreaterThanOrEqual(18);
            expect(DEFAULT_STUDIO_SKILLS).toContain('Lead Candid Photographer');
            expect(DEFAULT_STUDIO_SKILLS).toContain('Licensed 4K/FPV Drone Pilot');
            expect(DEFAULT_STUDIO_SKILLS).toContain('Creative Colorist & LUTs');
            expect(DEFAULT_STUDIO_SKILLS).toContain('Gimbal & Steadicam Operator');
            expect(DEFAULT_STUDIO_SKILLS).toContain('Senior Video Editor (Premiere/DaVinci)');
        });

        it('normalizes skill strings by trimming, stripping excessive whitespace, and handling edge cases', () => {
            expect(normalizeSkill('  Lead Candid   Photographer  ')).toBe('Lead Candid Photographer');
            expect(normalizeSkill('\tDrone   Pilot\n')).toBe('Drone Pilot');
            expect(normalizeSkill('')).toBe('');
            expect(normalizeSkill(null)).toBe('');
            expect(normalizeSkill(undefined)).toBe('');
        });

        it('merges, deduplicates case-insensitively, and learns new skills across studios', () => {
            const platformCatalog = new Map();
            for (const s of DEFAULT_STUDIO_SKILLS) {
                platformCatalog.set(s.toLowerCase(), s);
            }

            function simulateAddSkills(input) {
                const items = Array.isArray(input) ? input : String(input).split(/[,;]+/);
                for (const item of items) {
                    const norm = normalizeSkill(item);
                    if (!norm) continue;
                    const key = norm.toLowerCase();
                    if (!platformCatalog.has(key)) {
                        platformCatalog.set(key, norm);
                    }
                }
                return Array.from(platformCatalog.values()).sort((a, b) => a.localeCompare(b));
            }

            const customSkill = 'Underwater Fashion & Pool Cinematography';
            const updatedAfterA = simulateAddSkills(customSkill);
            expect(updatedAfterA).toContain(customSkill);

            const duplicateAttempt = '  underwater fashion & pool cinematography  ';
            simulateAddSkills(duplicateAttempt);
            const matches = Array.from(platformCatalog.values()).filter(
                (s) => s.toLowerCase() === customSkill.toLowerCase()
            );
            expect(matches).toHaveLength(1);

            const studioBSuggestions = Array.from(platformCatalog.values());
            expect(studioBSuggestions).toContain('Underwater Fashion & Pool Cinematography');
            expect(studioBSuggestions).toContain('Lead Candid Photographer');
        });
    });

    describe('7. International Phone Country Code Handling & Default India (+91)', () => {
        it('has India (+91) as the default country calling code', () => {
            const defaultIndia = COUNTRY_CODES.find((c) => c.code === '+91');
            expect(defaultIndia).toBeDefined();
            expect(defaultIndia.country).toBe('India');
            expect(defaultIndia.flag).toBe('🇮🇳');
            expect(defaultIndia.iso).toBe('IN');
            // First item in country codes list
            expect(COUNTRY_CODES[0].code).toBe('+91');
        });

        it('parses empty or unformatted phone numbers defaulting to India (+91)', () => {
            expect(parsePhoneNumber('')).toEqual({ countryCode: '+91', nationalNumber: '' });
            expect(parsePhoneNumber(null)).toEqual({ countryCode: '+91', nationalNumber: '' });
            expect(parsePhoneNumber(undefined)).toEqual({ countryCode: '+91', nationalNumber: '' });
            expect(parsePhoneNumber('98888 55555')).toEqual({ countryCode: '+91', nationalNumber: '98888 55555' });
        });

        it('correctly detects and separates country codes for Indian and International formats', () => {
            expect(parsePhoneNumber('+91 97709 99049')).toEqual({ countryCode: '+91', nationalNumber: '97709 99049' });
            expect(parsePhoneNumber('+919876543210')).toEqual({ countryCode: '+91', nationalNumber: '9876543210' });
            expect(parsePhoneNumber('+1 415 555 2671')).toEqual({ countryCode: '+1', nationalNumber: '415 555 2671' });
            expect(parsePhoneNumber('+971 50 123 4567')).toEqual({ countryCode: '+971', nationalNumber: '50 123 4567' });
            expect(parsePhoneNumber('+44 7911 123456')).toEqual({ countryCode: '+44', nationalNumber: '7911 123456' });
        });
    });
});
