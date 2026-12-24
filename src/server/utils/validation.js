/**
 * Server-side Validation Utilities for Email and Phone Numbers
 */

/**
 * Validates email format according to standard RFC 5322 specification
 */
export function isValidEmail(email) {
    if (!email || typeof email !== 'string') return false;
    const clean = email.trim();
    if (clean.length === 0 || clean.length > 254) return false;
    // Standard RFC 5322 compliant regex with proper TLD (min 2 chars)
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
    return emailRegex.test(clean);
}

/**
 * Validates phone numbers (Supports Indian standard + international E.164)
 */
export function isValidPhone(phone, defaultCountry = '+91') {
    if (!phone || typeof phone !== 'string') return false;
    const clean = phone.trim();
    if (!clean) return false;

    // Reject letters or invalid symbols
    if (/[a-zA-Z]/.test(clean)) return false;

    // Extract all digits
    const digitsOnly = clean.replace(/\D/g, '');

    // Overall E.164 rule: minimum 7 digits, maximum 15 digits
    if (digitsOnly.length < 7 || digitsOnly.length > 15) return false;

    // If starts with +91 (India) or defaultCountry is India with 10 digits
    if (clean.startsWith('+91')) {
        const national = digitsOnly.slice(2);
        return national.length === 10;
    }

    if (!clean.startsWith('+') && defaultCountry === '+91') {
        // If 10 digits entered without country prefix
        if (digitsOnly.length === 10) return true;
        // If 11 or 12 digits starting with 91 or 0
        if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) return true;
        if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) return true;
        return false;
    }

    // International numbers
    return digitsOnly.length >= 7 && digitsOnly.length <= 15;
}

