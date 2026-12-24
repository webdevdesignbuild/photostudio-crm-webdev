export function toPaise(amount) {
    if (amount === null || amount === undefined || amount === '') return 0;
    const num = Number(amount);
    if (!Number.isFinite(num)) return 0;
    return Math.round(num * 100);
}

export function fromPaise(paise) {
    if (!Number.isFinite(paise)) return 0;
    return Number((paise / 100).toFixed(2));
}

export function formatINR(amount, { decimals = 2 } = {}) {
    const num = Number(amount || 0);
    const safe = Number.isFinite(num) ? num : 0;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    }).format(safe);
}

const UPI_ID_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

export function isValidUpiId(upiId) {
    if (!upiId || typeof upiId !== 'string') return false;
    return UPI_ID_REGEX.test(upiId.trim());
}

export function buildUpiPaymentUri({ upiId, payeeName, amount, description = '', currency = 'INR' }) {
    const cleanUpi = String(upiId || '').trim();
    if (!cleanUpi) return '';
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) return '';

    const params = new URLSearchParams();
    params.set('pa', cleanUpi);
    params.set('pn', String(payeeName || 'Photography Studio').trim());
    params.set('am', numAmount.toFixed(2));
    params.set('cu', currency || 'INR');
    if (description) {
        params.set('tn', String(description).trim().slice(0, 80));
    }
    return `upi://pay?${params.toString().replace(/\+/g, '%20')}`;
}
