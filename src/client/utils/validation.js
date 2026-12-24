/**
 * Client-Side Validation Utilities for Forms (Email & Phone)
 */

export const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

/**
 * Validates email format strictly
 */
export function isValidEmail(email) {
    if (!email || typeof email !== 'string') return false;
    const clean = email.trim();
    if (clean.length === 0 || clean.length > 254) return false;
    return EMAIL_REGEX.test(clean);
}

/**
 * Validates email and returns friendly error message or null if valid
 */
export function validateEmail(email, { required = false, fieldName = 'Email address' } = {}) {
    if (!email || !email.trim()) {
        if (required) return `${fieldName} is required.`;
        return null; // Optional and empty is valid
    }
    const clean = email.trim();
    if (!isValidEmail(clean)) {
        return `Please enter a valid ${fieldName.toLowerCase()} (e.g. name@studio.com).`;
    }
    return null;
}

/**
 * Validates phone numbers (Supports Indian standard + international E.164)
 */
export function isValidPhone(phone, defaultCountry = '+91') {
    if (!phone || typeof phone !== 'string') return false;
    const clean = phone.trim();
    if (!clean) return false;

    // Reject letters or invalid characters
    if (/[a-zA-Z]/.test(clean)) return false;

    const digitsOnly = clean.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) return false;

    if (clean.startsWith('+91')) {
        const national = digitsOnly.slice(2);
        return national.length === 10;
    }

    if (!clean.startsWith('+') && defaultCountry === '+91') {
        if (digitsOnly.length === 10) return true;
        if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) return true;
        if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) return true;
        return false;
    }

    return digitsOnly.length >= 7 && digitsOnly.length <= 15;
}

/**
 * Validates phone number and returns friendly error message or null if valid
 */
export function validatePhone(phone, { required = false, fieldName = 'Phone number', defaultCountry = '+91' } = {}) {
    if (!phone || !phone.trim()) {
        if (required) return `${fieldName} is required.`;
        return null;
    }
    const clean = phone.trim();
    const digitsOnly = clean.replace(/\D/g, '');

    if (digitsOnly.length === 0) {
        if (required) return `${fieldName} is required.`;
        return null;
    }

    if (/[a-zA-Z]/.test(clean)) {
        return `${fieldName} cannot contain alphabetic characters.`;
    }

    if (clean.startsWith('+91')) {
        const national = digitsOnly.slice(2);
        if (national.length !== 10) {
            return `${fieldName} must be a valid 10-digit Indian phone number (entered ${national.length} digits).`;
        }
        return null;
    }

    if (!clean.startsWith('+') && defaultCountry === '+91') {
        if (digitsOnly.length !== 10) {
            return `${fieldName} must be a valid 10-digit phone number (entered ${digitsOnly.length} digits).`;
        }
        return null;
    }

    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
        return `${fieldName} must be between 7 and 15 digits (entered ${digitsOnly.length} digits).`;
    }

    return null;
}

