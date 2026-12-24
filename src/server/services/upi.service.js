import QRCode from 'qrcode';

const UPI_ID_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

export function isValidUpiId(upiId) {
    if (!upiId || typeof upiId !== 'string') return false;
    return UPI_ID_REGEX.test(upiId.trim());
}

/**
 * Generates a standard NPCI UPI Payment URI:
 * upi://pay?pa=photographer@upi&pn=Photographer&am=12500.00&cu=INR&tn=Wedding%20Payment
 */
export function buildUpiUri({ upiId, payeeName, amount, description = '', currency = 'INR' }) {
    const cleanUpi = String(upiId || '').trim();
    if (!isValidUpiId(cleanUpi)) {
        throw new Error('Invalid UPI ID format. Expected format like name@bank.');
    }

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
        throw new Error('UPI payment amount must be greater than zero.');
    }

    const cleanPayee = String(payeeName || 'Photography Studio').trim();
    const cleanDesc = String(description || 'Event Payment').trim().slice(0, 80);

    const params = new URLSearchParams();
    params.set('pa', cleanUpi);
    params.set('pn', cleanPayee);
    params.set('am', numAmount.toFixed(2));
    params.set('cu', currency || 'INR');
    if (cleanDesc) {
        params.set('tn', cleanDesc);
    }

    // URLSearchParams encodes spaces as '+', while standard UPI apps expect '%20'
    return `upi://pay?${params.toString().replace(/\+/g, '%20')}`;
}

export async function generateQrDataUrl(text, options = {}) {
    return QRCode.toDataURL(String(text || ''), {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: options.width || 300,
        color: {
            dark: '#0f172a',
            light: '#ffffff',
        },
    });
}

export async function generateQrSvg(text, options = {}) {
    return QRCode.toString(String(text || ''), {
        type: 'svg',
        errorCorrectionLevel: 'M',
        margin: 2,
        width: options.width || 300,
        color: {
            dark: '#0f172a',
            light: '#ffffff',
        },
    });
}

/**
 * Enforces verified confirmation rules before a UPI PaymentRequest can be marked paid.
 */
export function validateManualUpiVerification({ paymentRequest, transactionReference, confirmedByUser }) {
    if (!paymentRequest) {
        return { valid: false, error: 'Payment request not found.' };
    }
    if (paymentRequest.paymentStatus === 'paid') {
        return { valid: false, error: 'Payment request is already verified and marked as paid.' };
    }
    if (paymentRequest.paymentStatus === 'cancelled' || paymentRequest.paymentStatus === 'expired') {
        return { valid: false, error: `Cannot verify a ${paymentRequest.paymentStatus} payment request.` };
    }
    if (!confirmedByUser) {
        return { valid: false, error: 'Explicit manual verification confirmation is required.' };
    }
    const ref = String(transactionReference || '').trim();
    if (ref.length < 4) {
        return {
            valid: false,
            error: 'Valid UPI Transaction Reference / UTR number (minimum 4 characters) is required to verify payment.',
        };
    }
    return { valid: true, reference: ref };
}
