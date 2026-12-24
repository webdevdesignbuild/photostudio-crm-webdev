'use client';
import React, { useEffect, useState } from 'react';
import { QrCode, CheckCircle2, ShieldAlert, XCircle, Copy, Check } from 'lucide-react';
import { api } from '../../api/client';
import { formatINR, buildUpiPaymentUri, isValidUpiId } from '../../utils/currency';
import { QRCodeGenerator } from './QRCodeGenerator';
import { Badge } from '../common/Badge';
import { safeFormatDate } from '../../utils/date';

export const UpiPaymentCard = ({
    project,
    studio,
    summary,
    paymentRequests = [],
    onPaymentUpdated,
}) => {
    const defaultAmount = summary?.paymentPending > 0
        ? summary.paymentPending
        : (summary?.totalRevenue || Number(project?.quotedAmount || 0));

    const [paymentMode, setPaymentMode] = useState('full'); // 'full' | 'custom'
    const [customAmount, setCustomAmount] = useState(String(defaultAmount || ''));
    const [upiId, setUpiId] = useState(studio?.upiId || '');
    const [payeeName, setPayeeName] = useState(studio?.upiPayeeName || studio?.name || '');
    const [description, setDescription] = useState(
        `${project?.name || 'Event'} Payment`
    );

    const [creating, setCreating] = useState(false);
    const [error, setError] = useState('');
    const [copiedUri, setCopiedUri] = useState(false);

    // Verification form per pending request
    const [verifyingId, setVerifyingId] = useState(null);
    const [utrRef, setUtrRef] = useState('');
    const [confirmReceived, setConfirmReceived] = useState(false);
    const [verifyingSubmitting, setVerifyingSubmitting] = useState(false);

    useEffect(() => {
        if (paymentMode === 'full') {
            setCustomAmount(String(defaultAmount || ''));
        }
    }, [defaultAmount, paymentMode]);

    useEffect(() => {
        if (studio?.upiId && !upiId) setUpiId(studio.upiId);
        if ((studio?.upiPayeeName || studio?.name) && !payeeName) {
            setPayeeName(studio.upiPayeeName || studio.name);
        }
    }, [studio]);

    const activeAmount = paymentMode === 'full' ? Number(defaultAmount || 0) : Number(customAmount || 0);
    const previewUri = isValidUpiId(upiId) && activeAmount > 0
        ? buildUpiPaymentUri({ upiId, payeeName, amount: activeAmount, description })
        : '';

    const handleCreateRequest = async (e) => {
        e.preventDefault();
        setError('');
        if (!isValidUpiId(upiId)) {
            setError('Enter a valid UPI ID (e.g. photographer@okaxis).');
            return;
        }
        if (!Number.isFinite(activeAmount) || activeAmount <= 0) {
            setError('Payment amount must be greater than zero.');
            return;
        }
        try {
            setCreating(true);
            await api.post(`/projects/${project.id}/payment-request`, {
                amount: activeAmount,
                paymentMode,
                upiId: upiId.trim(),
                payeeName: payeeName.trim(),
                description: description.trim(),
            });
            if (onPaymentUpdated) onPaymentUpdated();
        } catch (err) {
            setError(err.message || 'Failed to generate UPI payment request');
        } finally {
            setCreating(false);
        }
    };

    const handleVerifyPayment = async (reqId) => {
        if (!confirmReceived) {
            setError('Please check the confirmation box verifying funds were received.');
            return;
        }
        if (utrRef.trim().length < 4) {
            setError('Enter a valid UPI Transaction Reference / UTR (min 4 characters).');
            return;
        }
        try {
            setError('');
            setVerifyingSubmitting(true);
            await api.post(`/payment-requests/${reqId}/verify`, {
                transactionReference: utrRef.trim(),
                confirmReceived: true,
            });
            setVerifyingId(null);
            setUtrRef('');
            setConfirmReceived(false);
            if (onPaymentUpdated) onPaymentUpdated();
        } catch (err) {
            setError(err.message || 'Verification failed');
        } finally {
            setVerifyingSubmitting(false);
        }
    };

    const handleCancelRequest = async (reqId) => {
        if (!window.confirm('Cancel this pending UPI payment request?')) return;
        try {
            await api.post(`/payment-requests/${reqId}/cancel`);
            if (onPaymentUpdated) onPaymentUpdated();
        } catch (err) {
            setError(err.message || 'Failed to cancel request');
        }
    };

    const handleCopyUri = (uri) => {
        navigator.clipboard?.writeText(uri);
        setCopiedUri(true);
        setTimeout(() => setCopiedUri(false), 2000);
    };

    const latestPending = paymentRequests.find((r) => r.paymentStatus === 'pending');

    return (
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-indigo-400" />
                    <div>
                        <h3 className="text-base font-bold text-white">UPI Payment Request & QR Code</h3>
                        <p className="text-[11px] text-slate-400">
                            Generate standard NPCI UPI QR codes. Payments remain pending until verified.
                        </p>
                    </div>
                </div>
                {latestPending && (
                    <Badge variant="warning" size="sm">
                        Pending Verification: {formatINR(latestPending.amount)}
                    </Badge>
                )}
            </div>

            {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Generator Form */}
                <form onSubmit={handleCreateRequest} className="lg:col-span-7 space-y-4 text-xs">
                    {/* Full vs Custom Toggle */}
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
                        <button
                            type="button"
                            onClick={() => setPaymentMode('full')}
                            className={`py-2 px-3 rounded-lg font-bold transition-all cursor-pointer ${
                                paymentMode === 'full'
                                    ? 'bg-indigo-600 text-white shadow'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            Pay Full Amount ({formatINR(defaultAmount, { decimals: 0 })})
                        </button>
                        <button
                            type="button"
                            onClick={() => setPaymentMode('custom')}
                            className={`py-2 px-3 rounded-lg font-bold transition-all cursor-pointer ${
                                paymentMode === 'custom'
                                    ? 'bg-indigo-600 text-white shadow'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            Pay Custom Amount
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block font-semibold text-slate-300 mb-1">Amount (₹) *</label>
                            <input
                                type="number"
                                step="0.01"
                                min="1"
                                required
                                disabled={paymentMode === 'full'}
                                value={paymentMode === 'full' ? defaultAmount : customAmount}
                                onChange={(e) => setCustomAmount(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono disabled:opacity-70"
                            />
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-300 mb-1">UPI ID (VPA) *</label>
                            <input
                                type="text"
                                required
                                placeholder="photographer@okaxis"
                                value={upiId}
                                onChange={(e) => setUpiId(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block font-semibold text-slate-300 mb-1">Payee / Business Name *</label>
                            <input
                                type="text"
                                required
                                value={payeeName}
                                onChange={(e) => setPayeeName(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                            />
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-300 mb-1">Payment Note</label>
                            <input
                                type="text"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={creating}
                        className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/25 disabled:opacity-50 cursor-pointer"
                    >
                        {creating ? 'Creating Payment Request...' : 'Create Payment Request & Generate UPI QR'}
                    </button>
                </form>

                {/* Right: Live QR Preview */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
                    <QRCodeGenerator
                        value={previewUri}
                        title={`Pay ${payeeName || 'Studio'} — ${formatINR(activeAmount)}`}
                        subtitle={`UPI ID: ${upiId}`}
                        fileName={`upi-qr-${project?.projectCode || 'payment'}`}
                        whatsappText={`Hi! Please scan or use this UPI payment link to pay ${formatINR(activeAmount)} for ${project?.name}:\n${previewUri}`}
                        size={170}
                        compact
                    />
                    {previewUri && (
                        <button
                            type="button"
                            onClick={() => handleCopyUri(previewUri)}
                            className="text-[11px] text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                            {copiedUri ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedUri ? 'Copied UPI URI!' : 'Copy UPI URI'}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Existing Payment Requests & Manual Verification */}
            {paymentRequests.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-800">
                    <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Payment Requests ({paymentRequests.length})
                        </h4>
                        <span className="text-[11px] text-amber-400 flex items-center gap-1">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Manual verification required before marking paid
                        </span>
                    </div>

                    <div className="space-y-2.5">
                        {paymentRequests.map((pr) => (
                            <div
                                key={pr.id}
                                className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3 text-xs"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-mono font-bold text-sm text-white">
                                                {formatINR(pr.amount)}
                                            </span>
                                            <Badge
                                                variant={
                                                    pr.paymentStatus === 'paid'
                                                        ? 'success'
                                                        : pr.paymentStatus === 'pending'
                                                        ? 'warning'
                                                        : 'neutral'
                                                }
                                                size="sm"
                                            >
                                                {pr.paymentStatus.toUpperCase()}
                                            </Badge>
                                            <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                                                {pr.paymentMode}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-400">
                                            UPI: <span className="font-mono">{pr.upiId}</span> • Created{' '}
                                            {safeFormatDate(pr.createdAt, 'dd MMM yyyy')}
                                            {pr.paymentReference && (
                                                <>
                                                    {' '}• UTR: <strong className="text-emerald-400 font-mono">{pr.paymentReference}</strong>
                                                </>
                                            )}
                                        </p>
                                    </div>

                                    {pr.paymentStatus === 'pending' && (
                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setVerifyingId(verifyingId === pr.id ? null : pr.id);
                                                    setUtrRef('');
                                                    setConfirmReceived(false);
                                                    setError('');
                                                }}
                                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                Verify & Mark Paid
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleCancelRequest(pr.id)}
                                                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] flex items-center gap-1 cursor-pointer"
                                            >
                                                <XCircle className="w-3.5 h-3.5" />
                                                Cancel
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {verifyingId === pr.id && pr.paymentStatus === 'pending' && (
                                    <div className="p-3 rounded-xl bg-slate-900 border border-emerald-500/30 space-y-3">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                                                UPI Transaction Reference / UTR Number *
                                            </label>
                                            <input
                                                type="text"
                                                placeholder="e.g. 429812345678 / UPI Ref"
                                                value={utrRef}
                                                onChange={(e) => setUtrRef(e.target.value)}
                                                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white font-mono"
                                            />
                                        </div>
                                        <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={confirmReceived}
                                                onChange={(e) => setConfirmReceived(e.target.checked)}
                                                className="rounded border-slate-700 bg-slate-950 text-emerald-500"
                                            />
                                            <span>
                                                I verify that {formatINR(pr.amount)} has been credited to my UPI/bank account.
                                            </span>
                                        </label>
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setVerifyingId(null)}
                                                className="px-3 py-1.5 rounded-lg text-[11px] text-slate-400 hover:text-white cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="button"
                                                disabled={verifyingSubmitting}
                                                onClick={() => handleVerifyPayment(pr.id)}
                                                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                                            >
                                                {verifyingSubmitting ? 'Verifying...' : 'Confirm Payment Received'}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
