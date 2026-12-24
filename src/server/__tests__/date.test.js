import { describe, it, expect } from 'vitest';
import { safeFormatDate, safeGetTime, safeToISOString, safeLocaleDateString } from '../../client/utils/date.js';

describe('Safe Date Utilities', () => {
    describe('safeFormatDate', () => {
        it('should format a valid ISO date string correctly', () => {
            const formatted = safeFormatDate('2026-11-06T12:00:00Z', 'dd MMM yyyy');
            expect(formatted).toBe('06 Nov 2026');
        });

        it('should format a valid Date object correctly', () => {
            const d = new Date(2026, 10, 6); // 6 Nov 2026
            const formatted = safeFormatDate(d, 'yyyy-MM-dd');
            expect(formatted).toBe('2026-11-06');
        });

        it('should return fallback for null', () => {
            expect(safeFormatDate(null)).toBe('-');
            expect(safeFormatDate(null, 'dd MMM yyyy', 'No date')).toBe('No date');
        });

        it('should return fallback for undefined', () => {
            expect(safeFormatDate(undefined)).toBe('-');
        });

        it('should return fallback for empty string', () => {
            expect(safeFormatDate('')).toBe('-');
        });

        it('should return fallback for invalid date strings without throwing RangeError', () => {
            expect(safeFormatDate('invalid-time-value')).toBe('-');
            expect(safeFormatDate('2026-99-99')).toBe('-');
        });
    });

    describe('safeGetTime', () => {
        it('should return valid epoch milliseconds for valid dates', () => {
            const time = safeGetTime('2026-11-06T00:00:00Z');
            expect(time).toBeGreaterThan(0);
        });

        it('should return fallback 0 for invalid or missing dates', () => {
            expect(safeGetTime(null)).toBe(0);
            expect(safeGetTime(undefined)).toBe(0);
            expect(safeGetTime('invalid')).toBe(0);
        });
    });

    describe('safeToISOString', () => {
        it('should convert valid dates to ISO string', () => {
            const iso = safeToISOString(new Date('2026-11-06T12:00:00Z'));
            expect(iso).toBe('2026-11-06T12:00:00.000Z');
        });

        it('should return fallback for invalid date strings without throwing RangeError: Invalid time value', () => {
            expect(safeToISOString('invalid-time-value')).toBe('');
            expect(safeToISOString(null, 'fallback')).toBe('fallback');
            expect(safeToISOString(undefined)).toBe('');
            expect(safeToISOString('2026-99-99')).toBe('');
        });
    });

    describe('safeLocaleDateString', () => {
        it('should format valid date to locale string without throwing', () => {
            const res = safeLocaleDateString('2026-11-06T12:00:00Z');
            expect(typeof res).toBe('string');
            expect(res.length).toBeGreaterThan(0);
        });

        it('should return fallback for invalid dates', () => {
            expect(safeLocaleDateString('invalid', 'en-IN', {}, 'N/A')).toBe('N/A');
            expect(safeLocaleDateString(null)).toBe('-');
        });
    });
});

