import { describe, it, expect } from 'vitest';
import { isValidEmail as serverIsValidEmail, isValidPhone as serverIsValidPhone } from '../utils/validation.js';
import { isValidEmail as clientIsValidEmail, isValidPhone as clientIsValidPhone, validateEmail, validatePhone } from '../../client/utils/validation.js';
import { z } from 'zod';

describe('Form Validation Utilities — Email and Phone Numbers', () => {
    describe('1. Server-side Email Validation (isValidEmail)', () => {
        it('accepts standard valid email addresses', () => {
            const validEmails = [
                'owner@auralumina.com',
                'amit.sharma@studio.co.in',
                'team+weddings@photostudio.io',
                'contact_us123@sub.domain.org',
                'lead-capture@agency.photography',
            ];
            for (const email of validEmails) {
                expect(serverIsValidEmail(email), `Expected ${email} to be valid`).toBe(true);
            }
        });

        it('rejects invalid or malformed email addresses', () => {
            const invalidEmails = [
                '',
                '   ',
                null,
                undefined,
                12345,
                'plainaddress',
                '@missingusername.com',
                'username@',
                'username@.com',
                'username@domain',
                'user name@domain.com',
                'user@domain..com',
                'user@domain,com',
                'a'.repeat(250) + '@domain.com', // Exceeds 254 chars RFC limit
            ];
            for (const email of invalidEmails) {
                expect(serverIsValidEmail(email), `Expected ${email} to be invalid`).toBe(false);
            }
        });
    });

    describe('2. Server-side Phone Validation (isValidPhone)', () => {
        it('accepts valid Indian phone numbers in various formats', () => {
            const validIndianPhones = [
                '+91 98888 55555',
                '+919888855555',
                '+91-98765-43210',
                '9888855555',       // 10 digits national
                '09888855555',      // 11 digits with leading 0
                '919888855555',     // 12 digits with 91 prefix
                '+91 80 2345 6789', // 10 digits total national
            ];
            for (const phone of validIndianPhones) {
                expect(serverIsValidPhone(phone), `Expected Indian phone ${phone} to be valid`).toBe(true);
            }
        });

        it('accepts valid international phone numbers', () => {
            const validInternational = [
                '+14155552671',      // US / Canada
                '+442071234567',     // UK
                '+971 50 123 4567',  // UAE
                '+65 6789 0123',     // Singapore
                '+61 412 345 678',   // Australia
            ];
            for (const phone of validInternational) {
                expect(serverIsValidPhone(phone), `Expected international phone ${phone} to be valid`).toBe(true);
            }
        });

        it('rejects invalid phone numbers (letters, improper lengths, empty)', () => {
            const invalidPhones = [
                '',
                '   ',
                null,
                undefined,
                '98888ABCD5',       // Letters
                '+91 98888',        // Only 5 digits (India requires 10)
                '+91 988885555555', // 12 national digits (India requires 10)
                '12345',            // Too short for any phone (< 7 digits)
                '+123456789012345678', // Too long (> 15 digits)
                'phone-number',
            ];
            for (const phone of invalidPhones) {
                expect(serverIsValidPhone(phone), `Expected ${phone} to be invalid`).toBe(false);
            }
        });
    });

    describe('3. Client-side Validation Functions (validateEmail & validatePhone)', () => {
        it('validateEmail provides friendly error messages for required and format errors', () => {
            // Required field error
            expect(validateEmail('', { required: true, fieldName: 'Client email' }))
                .toBe('Client email is required.');
            
            // Optional field: blank should return null
            expect(validateEmail('', { required: false, fieldName: 'Client email' }))
                .toBeNull();
            
            // Format error
            expect(validateEmail('invalid-email@', { required: false, fieldName: 'Client email' }))
                .toContain('Please enter a valid client email');
            
            // Valid email
            expect(validateEmail('valid@example.com', { required: true, fieldName: 'Client email' }))
                .toBeNull();
        });

        it('validatePhone provides friendly error messages for required, letters, and length errors', () => {
            // Required field error
            expect(validatePhone('', { required: true, fieldName: 'Mobile phone' }))
                .toBe('Mobile phone is required.');

            // Optional field: blank should return null
            expect(validatePhone('', { required: false, fieldName: 'Mobile phone' }))
                .toBeNull();

            // Letters error
            expect(validatePhone('+91 98888callme', { fieldName: 'Mobile phone' }))
                .toBe('Mobile phone cannot contain alphabetic characters.');

            // Indian length error
            expect(validatePhone('+91 98888', { fieldName: 'Mobile phone' }))
                .toContain('must be a valid 10-digit Indian phone number');

            // 10 digits without +91 prefix
            expect(validatePhone('9888855555', { fieldName: 'Mobile phone' }))
                .toBeNull();

            // Valid +91
            expect(validatePhone('+91 98888 55555', { fieldName: 'Mobile phone' }))
                .toBeNull();
        });
    });

    describe('4. Zod Schema Integration with Custom Phone and Email Refinements', () => {
        const clientSchema = z.object({
            name: z.string().min(2),
            phone: z.string().optional().nullable().refine(
                (val) => !val || serverIsValidPhone(val),
                { message: 'Invalid phone number format.' }
            ),
            email: z.string().trim().optional().nullable().refine(
                (val) => !val || serverIsValidEmail(val),
                { message: 'Invalid email address format.' }
            ),
        });

        it('passes schema parsing when valid phone and email are provided', () => {
            const valid = clientSchema.safeParse({
                name: 'Ananya Sharma',
                phone: '+91 98888 55555',
                email: 'ananya@gmail.com',
            });
            expect(valid.success).toBe(true);
        });

        it('passes schema parsing when optional phone or email is null or omitted', () => {
            const valid1 = clientSchema.safeParse({
                name: 'Ananya Sharma',
                phone: '+91 98888 55555',
                email: null,
            });
            expect(valid1.success).toBe(true);

            const valid2 = clientSchema.safeParse({
                name: 'Ananya Sharma',
                phone: null,
                email: 'ananya@gmail.com',
            });
            expect(valid2.success).toBe(true);
        });

        it('fails schema parsing with explicit error message when phone is invalid', () => {
            const result = clientSchema.safeParse({
                name: 'Ananya Sharma',
                phone: '1234',
                email: 'ananya@gmail.com',
            });
            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errors[0].message).toBe('Invalid phone number format.');
            }
        });

        it('fails schema parsing with explicit error message when email is invalid', () => {
            const result = clientSchema.safeParse({
                name: 'Ananya Sharma',
                phone: '+91 98888 55555',
                email: 'invalid-email-address',
            });
            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errors[0].message).toBe('Invalid email address format.');
            }
        });
    });
});

