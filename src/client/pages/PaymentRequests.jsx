'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
    QrCode,
    Plus,
    CheckCircle2,
    XCircle,
    ExternalLink,
    ShieldAlert,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { formatINR, isValidUpiId } from '../utils/currency';
import { safeFormatDate } from '../utils/date';
import { QRCodeGenerator } from '../components/expenses/QRCodeGenerator';

export const PaymentRequests = () => {
    const { activeStudio } = useAuth();
    const [requests, setRequests] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('all');

    // Create Modal
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [form, setForm] = useState({
        projectId: '',
        paymentMode: 'full',
        amount: '',
        upiId: '',
        payeeName: '',
        description: '',
    });
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState('');

    // QR Modal
    const [activeQrRequest, setActiveQrRequest] = useState(null);

    // Verify Modal
    const [verifyTarget, setVerifyTarget] = useState(null);
    const [utrRef, setUtrRef] = useState('');
    const [confirmReceived, setConfirmReceived] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [verifyError, setVerifyError] = useState('');

    const fetchAll = async () => {
        try {
            setLoading(true);
            const [reqRes, projRes] = await Promise.all([
                api.get(`/payment-requests?status=${statusFilter}`),
                api.get('/projects?limit=100'),
            ]);
            setRequests(Array.isArray(reqRes) ? reqRes : []);
            const projList = projRes?.data || [];
            setProjects(projList);
            if (projList.length > 0 && !form.projectId) {
                const first = projList[0];
                const defaultAmt = first.metrics?.outstandingBalance > 0
                    ? first.metrics.outstandingBalance
                    : Number(first.quotedAmount || 0);
                setForm((prev) => ({
                    ...prev,
                    projectId: first.id,
                    amount: String(defaultAmt || ''),
                    upiId: activeStudio?.upiId || '',
                    payeeName: activeStudio?.upiPayeeName || activeStudio?.studioName || '',
                    description: `${first.name} Payment`,
                }));
            }
        } catch (err) {
            console.error('Failed to load payment requests:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAll();
    }, [statusFilter]);

    const handleProjectChange = (pid) => {
        const proj = projects.find((p) => p.id === pid);
        const defaultAmt = proj
            ? (proj.metrics?.outstandingBalance > 0 ? proj.metrics.outstandingBalance : Number(proj.quotedAmount || 0))
            : '';
        setForm((prev) => ({
            ...prev,
            projectId: pid,
            amount: prev.paymentMode === 'full' ? String(defaultAmt || '') : prev.amount,
            description: proj ? `${proj.name} Payment` : prev.description,
        }));
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        setError('');
        if (!form.projectId) {
            setError('Please select a project.');
            return;
        }
        if (!isValidUpiId(form.upiId)) {
            setError('Please enter a valid UPI ID (e.g. name@okaxis).');
            return;
        }
        const amt = parseFloat(form.amount);
        if (!Number.isFinite(amt) || amt <= 0) {
            setError('Amount must be greater than zero.');
            return;
        }

        try {
            setCreating(true);
            const created = await api.post(`/projects/${form.projectId}/payment-request`, {
                amount: amt,
                paymentMode: form.paymentMode,
                upiId: form.upiId.trim(),
                payeeName: form.payeeName.trim(),
                description: form.description.trim(),
            });
            setIsCreateOpen(false);
            setActiveQrRequest(created);
            fetchAll();
        } catch (err) {
            setError(err.message || 'Failed to create payment request');
        } finally {
            setCreating(false);
        }
    };

    const handleVerify = async (e) => {
        e.preventDefault();
        setVerifyError('');
        if (!confirmReceived) {
            setVerifyError('Please confirm that funds were received in your account.');
            return;
        }
        if (utrRef.trim().length < 4) {
            setVerifyError('Enter a valid UTR / Transaction Reference (min 4 characters).');
            return;
        }
        try {
            setVerifying(true);
            await api.post(`/payment-requests/${verifyTarget.id}/verify`, {
                transactionReference: utrRef.trim(),
                confirmReceived: true,
            });
            setVerifyTarget(null);
            setUtrRef('');
            setConfirmReceived(false);
            fetchAll();
        } catch (err) {
            setVerifyError(err.message || 'Verification failed');
        } finally {
            setVerifying(false);
        }
    };

    const handleCancel = async (reqItem) => {
        if (!window.confirm('Cancel this pending UPI payment request?')) return;
        try {
            await api.post(`/payment-requests/${reqItem.id}/cancel`);
            fetchAll();
        } catch (err) {
            alert(err.message || 'Failed to cancel request');
        }
    };

    const selectedProj = projects.find((p) => p.id === form.projectId);
    const fullProjAmount = selectedProj
        ? (selectedProj.metrics?.outstandingBalance > 0
              ? selectedProj.metrics.outstandingBalance
              : Number(selectedProj.quotedAmount || 0))
        : 0;

    return (
        <div className="space-y-6 font-sans">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                        <QrCode className="w-6 h-6 text-indigo-400" />
                        UPI Payment Requests
                    </h1>
                    <p className="text-sm text-slate-400">
                        Generate UPI QR payment requests and verify received transactions before marking paid.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setError('');
                        setIsCreateOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 shadow-lg shadow-indigo-600/25 cursor-pointer"
                >
                    <Plus className="w-4 h-4" />
                    <span>New UPI Payment Request</span>
                </button>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    {['all', 'pending', 'paid', 'cancelled'].map((st) => (
                        <button
                            key={st}
                            type="button"
                            onClick={() => setStatusFilter(st)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                                statusFilter === st
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                            }`}
                        >
                            {st}
                        </button>
                    ))}
                </div>

                <span className="text-xs text-amber-400 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    Opening a QR never auto-completes payment — UTR verification required.
                </span>
            </div>

            {/* Table */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                </div>
            ) : requests.length === 0 ? (
                <div className="glass-panel p-10 rounded-2xl border border-slate-800 text-center text-xs text-slate-400">
                    No UPI payment requests found. Click <strong>New UPI Payment Request</strong> to generate a QR code.
                </div>
            ) : (
                <div className="rounded-2xl border border-slate-800 overflow-hidden bg-slate-900/40">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-900/90 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                                <tr>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Project / Client</th>
                                    <th className="px-4 py-3">UPI Details</th>
                                    <th className="px-4 py-3">Mode</th>
                                    <th className="px-4 py-3 text-right">Amount</th>
                                    <th className="px-4 py-3 text-center">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70 text-slate-200">
                                {requests.map((pr) => (
                                    <tr key={pr.id} className="hover:bg-slate-900/60 transition-colors">
                                        <td className="px-4 py-3 whitespace-nowrap text-slate-400">
                                            {safeFormatDate(pr.createdAt, 'dd MMM yyyy')}
                                        </td>
                                        <td className="px-4 py-3">
                                            <Link
                                                href={`/projects/${pr.projectId}/financials`}
                                                className="font-bold text-indigo-400 hover:underline flex items-center gap-1"
                                            >
                                                <span>{pr.project?.name}</span>
                                                <ExternalLink className="w-3 h-3" />
                                            </Link>
                                            <span className="text-[11px] text-slate-400">
                                                {pr.project?.client?.name}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="font-mono text-white block">{pr.upiId}</span>
                                            <span className="text-[10px] text-slate-400">{pr.payeeName}</span>
                                        </td>
                                        <td className="px-4 py-3 uppercase text-[10px] font-bold text-slate-300">
                                            {pr.paymentMode}
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono font-bold text-white">
                                            {formatINR(pr.amount)}
                                        </td>
                                        <td className="px-4 py-3 text-center">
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
                                            {pr.paymentReference && (
                                                <span className="block text-[10px] font-mono text-emerald-400 mt-0.5">
                                                    UTR: {pr.paymentReference}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                {pr.upiUri && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveQrRequest(pr)}
                                                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-400 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                                                    >
                                                        <QrCode className="w-3.5 h-3.5" />
                                                        <span>QR</span>
                                                    </button>
                                                )}
                                                {pr.paymentStatus === 'pending' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setVerifyTarget(pr);
                                                                setUtrRef('');
                                                                setConfirmReceived(false);
                                                                setVerifyError('');
                                                            }}
                                                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                                                        >
                                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                                            <span>Verify</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCancel(pr)}
                                                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-400 cursor-pointer"
                                                            title="Cancel request"
                                                        >
                                                            <XCircle className="w-3.5 h-3.5" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Create Payment Request Modal */}
            <Modal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                title="Create UPI Payment Request"
                subtitle="Generate a standard UPI QR code for full or custom client payment."
            >
                <form onSubmit={handleCreate} className="space-y-4 text-xs">
                    {error && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">Project / Event *</label>
                        <select
                            required
                            value={form.projectId}
                            onChange={(e) => handleProjectChange(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                            <option value="">Select Project...</option>
                            {projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.name} ({p.client?.name})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
                        <button
                            type="button"
                            onClick={() =>
                                setForm((prev) => ({
                                    ...prev,
                                    paymentMode: 'full',
                                    amount: String(fullProjAmount || ''),
                                }))
                            }
                            className={`py-2 px-3 rounded-lg font-bold cursor-pointer ${
                                form.paymentMode === 'full' ? 'bg-indigo-600 text-white' : 'text-slate-400'
                            }`}
                        >
                            Pay Full Amount
                        </button>
                        <button
                            type="button"
                            onClick={() => setForm((prev) => ({ ...prev, paymentMode: 'custom' }))}
                            className={`py-2 px-3 rounded-lg font-bold cursor-pointer ${
                                form.paymentMode === 'custom' ? 'bg-indigo-600 text-white' : 'text-slate-400'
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
                                disabled={form.paymentMode === 'full'}
                                value={form.amount}
                                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono disabled:opacity-70"
                            />
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-300 mb-1">UPI ID *</label>
                            <input
                                type="text"
                                required
                                placeholder="photographer@okaxis"
                                value={form.upiId}
                                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block font-semibold text-slate-300 mb-1">Payee Name *</label>
                            <input
                                type="text"
                                required
                                value={form.payeeName}
                                onChange={(e) => setForm({ ...form, payeeName: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                            />
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-300 mb-1">Description</label>
                            <input
                                type="text"
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsCreateOpen(false)}
                            className="px-4 py-2 text-slate-400 hover:text-white cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={creating}
                            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                            {creating ? 'Generating...' : 'Generate UPI QR'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* QR Modal */}
            <Modal
                isOpen={!!activeQrRequest}
                onClose={() => setActiveQrRequest(null)}
                title={`UPI Payment QR — ${formatINR(activeQrRequest?.amount || 0)}`}
                subtitle={`${activeQrRequest?.project?.name || ''} • Payee: ${activeQrRequest?.payeeName || ''}`}
            >
                {activeQrRequest && (
                    <div className="space-y-4 py-2">
                        <QRCodeGenerator
                            value={activeQrRequest.upiUri}
                            title={`Pay ${activeQrRequest.payeeName} — ${formatINR(activeQrRequest.amount)}`}
                            subtitle={`UPI ID: ${activeQrRequest.upiId}`}
                            fileName={`upi-qr-${activeQrRequest.project?.projectCode || activeQrRequest.id}`}
                            whatsappText={`Please pay ${formatINR(activeQrRequest.amount)} for ${activeQrRequest.project?.name || 'Event'} via UPI:\n${activeQrRequest.upiUri}`}
                            size={220}
                        />
                        <p className="text-[11px] text-center text-slate-400">
                            Status: <strong className="uppercase">{activeQrRequest.paymentStatus}</strong> — Payment is only recorded after UTR verification.
                        </p>
                    </div>
                )}
            </Modal>

            {/* Verify Payment Modal */}
            <Modal
                isOpen={!!verifyTarget}
                onClose={() => setVerifyTarget(null)}
                title="Verify & Mark UPI Payment Received"
                subtitle="Enter the UTR / Transaction Reference after confirming funds in your bank/UPI app."
            >
                {verifyTarget && (
                    <form onSubmit={handleVerify} className="space-y-4 text-xs">
                        {verifyError && (
                            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400">
                                {verifyError}
                            </div>
                        )}
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                            <div className="flex justify-between">
                                <span className="text-slate-400">Project:</span>
                                <span className="font-bold text-white">{verifyTarget.project?.name}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-400">Amount:</span>
                                <span className="font-mono font-bold text-emerald-400">{formatINR(verifyTarget.amount)}</span>
                            </div>
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-300 mb-1">
                                UPI Transaction Reference / UTR Number *
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. 429812345678"
                                value={utrRef}
                                onChange={(e) => setUtrRef(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                            />
                        </div>
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={confirmReceived}
                                onChange={(e) => setConfirmReceived(e.target.checked)}
                                className="rounded border-slate-700 bg-slate-950 text-emerald-500"
                            />
                            <span>I confirm that {formatINR(verifyTarget.amount)} has been credited to my account.</span>
                        </label>
                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                            <button
                                type="button"
                                onClick={() => setVerifyTarget(null)}
                                className="px-4 py-2 text-slate-400 hover:text-white cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={verifying}
                                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                                {verifying ? 'Verifying...' : 'Confirm Payment Received'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    );
};
