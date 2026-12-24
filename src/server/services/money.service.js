/**
 * Decimal-safe monetary calculation utilities using integer paise (1 INR = 100 paise)
 * to eliminate IEEE-754 floating-point precision errors across financial summaries.
 */

export function toPaise(amount) {
    if (amount === null || amount === undefined || amount === '') return 0;
    const num = typeof amount === 'object' && typeof amount.toNumber === 'function'
        ? amount.toNumber()
        : Number(amount);
    if (!Number.isFinite(num)) return 0;
    return Math.round(num * 100);
}

export function fromPaise(paise) {
    if (!Number.isFinite(paise)) return 0;
    return Number((paise / 100).toFixed(2));
}

export function addAmounts(...amounts) {
    const totalPaise = amounts.reduce((sum, val) => sum + toPaise(val), 0);
    return fromPaise(totalPaise);
}

export function subtractAmounts(a, b) {
    return fromPaise(toPaise(a) - toPaise(b));
}

export function sumAmounts(items, selector = (x) => x) {
    const totalPaise = (items || []).reduce((sum, item) => sum + toPaise(selector(item)), 0);
    return fromPaise(totalPaise);
}

export function calculateProfitMargin(revenueAmount, expenseAmount) {
    const revPaise = toPaise(revenueAmount);
    const expPaise = toPaise(expenseAmount);
    if (revPaise <= 0) return 0;
    const profitPaise = revPaise - expPaise;
    return Number(((profitPaise / revPaise) * 100).toFixed(2));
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
