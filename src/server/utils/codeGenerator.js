/**
 * Utility for generating studio-prefixed sequential codes
 * Format: [PREFIX]-[SERIES][001-999]
 * e.g., Swapnil mali photo -> SM-A001 to SM-A999, then SM-B001 to SM-B999, etc.
 */

/**
 * Extracts a 2-character uppercase prefix from the studio name.
 * e.g., "Swapnil mali photo" -> "SM"
 *       "Aura Lumina Studios" -> "AL"
 *       "Lumos Photography"   -> "LP"
 *       "Prisma"              -> "PR"
 */
export function getStudioInitials(studioName) {
    if (!studioName || typeof studioName !== 'string') return 'ST';
    const words = studioName
        .trim()
        .split(/[\s\-_]+/)
        .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
        .filter(Boolean);

    if (words.length >= 2) {
        const first = words[0].charAt(0).toUpperCase();
        const second = words[1].charAt(0).toUpperCase();
        if (first && second) return `${first}${second}`;
    }

    if (words.length === 1) {
        const clean = words[0].toUpperCase();
        if (clean.length >= 2) return clean.slice(0, 2);
        if (clean.length === 1) return `${clean}S`;
    }

    return 'ST';
}

/**
 * Formats a 1-based sequential integer into a code.
 * 1 -> A001
 * 999 -> A999
 * 1000 -> B001
 * 1998 -> B999
 * 1999 -> C001
 */
export function formatEmployeeCode(prefix, seq) {
    const cleanPrefix = (prefix || 'ST').toUpperCase();
    const safeSeq = Math.max(1, Number(seq) || 1);
    const seriesIndex = Math.floor((safeSeq - 1) / 999); // 0 = A, 1 = B, etc.
    const seriesLetter = String.fromCharCode(65 + (seriesIndex % 26));
    const number = ((safeSeq - 1) % 999) + 1; // 1 to 999
    const formattedNumber = String(number).padStart(3, '0');
    return `${cleanPrefix}-${seriesLetter}${formattedNumber}`;
}

/**
 * Given existing staff profiles for a studio, determines the next unused sequential code.
 */
export function generateNextEmployeeCode(prefix, existingStaffList = []) {
    const cleanPrefix = (prefix || 'ST').toUpperCase();
    const regex = new RegExp(`^${cleanPrefix}-([A-Z])(\\d{3})$`);
    const existingCodes = new Set();
    let maxSeq = 0;

    for (const s of existingStaffList) {
        if (!s?.employeeCode) continue;
        const code = String(s.employeeCode).trim().toUpperCase();
        existingCodes.add(code);

        const match = code.match(regex);
        if (match) {
            const letter = match[1];
            const num = parseInt(match[2], 10);
            const letterOffset = letter.charCodeAt(0) - 65; // 'A' = 0, 'B' = 1...
            const seq = letterOffset * 999 + num;
            if (seq > maxSeq) {
                maxSeq = seq;
            }
        }
    }

    let candidateSeq = maxSeq + 1;
    let candidateCode = formatEmployeeCode(cleanPrefix, candidateSeq);
    while (existingCodes.has(candidateCode)) {
        candidateSeq++;
        candidateCode = formatEmployeeCode(cleanPrefix, candidateSeq);
    }

    return candidateCode;
}

