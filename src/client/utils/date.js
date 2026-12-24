import { format, isValid } from 'date-fns';

/**
 * Safely formats a date value without throwing 'RangeError: Invalid time value'.
 * Returns fallback if the date is null, undefined, empty, or invalid.
 */
export function safeFormatDate(dateVal, formatStr = 'dd MMM yyyy', fallback = '-') {
    if (!dateVal) return fallback;
    try {
        const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
        if (!isValid(d) || isNaN(d.getTime())) {
            return fallback;
        }
        return format(d, formatStr);
    } catch {
        return fallback;
    }
}

/**
 * Safely gets epoch timestamp in milliseconds for reliable sorting.
 * Returns fallback (default 0) for null, undefined, or invalid dates.
 */
export function safeGetTime(dateVal, fallback = 0) {
    if (!dateVal) return fallback;
    try {
        const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
        const t = d.getTime();
        return isNaN(t) ? fallback : t;
    } catch {
        return fallback;
    }
}

/**
 * Safely converts a date to ISO string without throwing 'RangeError: Invalid time value'.
 * Returns fallback (default '') if null, undefined, or invalid.
 */
export function safeToISOString(dateVal, fallback = '') {
    if (!dateVal) return fallback;
    try {
        const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
        if (!isValid(d) || isNaN(d.getTime())) {
            return fallback;
        }
        return d.toISOString();
    } catch {
        return fallback;
    }
}

/**
 * Safely formats a date to localized locale string (e.g. en-IN) without throwing.
 */
export function safeLocaleDateString(dateVal, locale = 'en-IN', options = {}, fallback = '-') {
    if (!dateVal) return fallback;
    try {
        const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
        if (!isValid(d) || isNaN(d.getTime())) {
            return fallback;
        }
        return d.toLocaleDateString(locale, options);
    } catch {
        return fallback;
    }
}
