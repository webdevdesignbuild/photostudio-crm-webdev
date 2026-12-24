'use client';
import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { QRCodeGenerator } from './QRCodeGenerator';
import { ExpensePDFGenerator } from './ExpensePDFGenerator';
import { api } from '../../api/client';
import { formatINR } from '../../utils/currency';
import { safeFormatDate } from '../../utils/date';
import {
    Link as LinkIcon,
    Copy,
    Check,
    Trash2,
    Share2,
    FileText,
    QrCode,
    ShieldCheck,
    ExternalLink,
} from 'lucide-react';

export const ShareExpenseModal = ({
    isOpen,
    onClose,
    studio,
    project,
    expenses = [],
    summary,
    shares = [],
    paymentRequests = [],
    onSharesUpdated,
}) => {
    const [activeView, setActiveView] = useState('share'); // 'share' | 'pdf'
    const [visibility, setVisibility] = useState({
        showExpenseBreakdown: true,
        showTotalAmount: true,
        showClientPaymentDetails: true,
        showPhotographerContact: true,
        showPaymentQr: true,
    });
    const [expiresInDays, setExpiresInDays] = useState('30');
    const [creating, setCreating] = useState(false);
    const [copiedToken, setCopiedToken] = useState('');
    const [error, setError] = useState('');

    const activeShares = (shares || []).filter((s) => s.isActive);
    const latestActiveShare = activeShares[0] || null;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const latestShareUrl = latestActiveShare ? `${origin}/shared/event/${latestActiveShare.shareToken}` : '';
    const pendingPaymentRequest = (paymentRequests || []).find((pr) => pr.paymentStatus === 'pending') || null;

    const handleCreateShare = async () => {
        try {
            setCreating(true);
            setError('');
            await api.post(`/projects/${project.id}/share-expense`, {
                visibilitySettings: visibility,
                expiresInDays: expiresInDays === 'never' ? null : parseInt(expiresInDays, 10),
            });
            if (onSharesUpdated) onSharesUpdated();
        } catch (err) {
            setError(err.message || 'Failed to generate public share link');
        } finally {
            setCreating(false);
        }
    };

    const handleRevoke = async (shareId) => {
        if (!window.confirm('Revoke this public share link? Anyone with the link or QR code will no longer be able to view it.')) {
            return;
        }
        try {
            await api.delete(`/projects/${project.id}/share-expense/${shareId}`);
            if (onSharesUpdated) onSharesUpdated();
        } catch (err) {
            setError(err.message || 'Failed to revoke share link');
        }
    };

    const handleCopy = (url, token) => {
        navigator.clipboard?.writeText(url);
        setCopiedToken(token);
        setTimeout(() => setCopiedToken(''), 2000);
    };

    const handleWhatsAppShare = () => {
        const lines = [
            `*Event Expense Statement: ${project?.name}*`,
            studio?.name ? `From: ${studio.name}` : '',
            `Total Expenses: ${formatINR(summary?.totalExpenses || 0)}`,
            latestShareUrl ? `View Statement & QR: ${latestShareUrl}` : '',
        ].filter(Boolean);
        window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Share Expense Summary: ${project?.name || ''}`}
            subtitle="Generate public links, QR codes, WhatsApp shares, and printable PDF statements."
            maxWidth="2xl"
        >
            <div className="space-y-5 text-xs">
                {/* Switch between Sharing Controls and PDF Preview */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3 print:hidden">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveView('share')}
                            className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer ${
                                activeView === 'share'
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                        >
                            <QrCode className="w-4 h-4" />
                            <span>Public Link & QR Code</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveView('pdf')}
                            className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer ${
                                activeView === 'pdf'
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                        >
                            <FileText className="w-4 h-4" />
                            <span>PDF & Print Statement</span>
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={handleWhatsAppShare}
                        className="px-3.5 py-2 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 cursor-pointer"
                    >
                        <Share2 className="w-4 h-4" />
                        <span>Share via WhatsApp</span>
                    </button>
                </div>

                {error && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400">
                        {error}
                    </div>
                )}

                {activeView === 'share' ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Left: Privacy & Link Generator */}
                        <div className="lg:col-span-7 space-y-4">
                            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                                <div className="flex items-center gap-2 text-indigo-400 font-bold uppercase text-[11px] tracking-wider">
                                    <ShieldCheck className="w-4 h-4" />
                                    <span>Public Privacy Controls</span>
                                </div>
                                <p className="text-[11px] text-slate-400">
                                    Internal notes, private receipts, and internal profit margins are never exposed publicly.
                                </p>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                                    {[
                                        { key: 'showExpenseBreakdown', label: 'Show expense breakdown' },
                                        { key: 'showTotalAmount', label: 'Show total amount' },
                                        { key: 'showClientPaymentDetails', label: 'Show client payment details' },
                                        { key: 'showPhotographerContact', label: 'Show photographer contact' },
                                        { key: 'showPaymentQr', label: 'Show pending payment QR' },
                                    ].map((opt) => (
                                        <label
                                            key={opt.key}
                                            className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={visibility[opt.key]}
                                                onChange={(e) =>
                                                    setVisibility((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                                                }
                                                className="rounded border-slate-700 bg-slate-950 text-indigo-500"
                                            />
                                            <span className="text-slate-200 font-medium">{opt.label}</span>
                                        </label>
                                    ))}
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                                    <div className="flex items-center gap-2">
                                        <span className="text-slate-400 font-semibold">Link Expiry:</span>
                                        <select
                                            value={expiresInDays}
                                            onChange={(e) => setExpiresInDays(e.target.value)}
                                            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                        >
                                            <option value="7">7 Days</option>
                                            <option value="30">30 Days</option>
                                            <option value="90">90 Days</option>
                                            <option value="never">No Expiry</option>
                                        </select>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={creating}
                                        onClick={handleCreateShare}
                                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5 shadow-lg shadow-indigo-600/25 cursor-pointer disabled:opacity-50"
                                    >
                                        <LinkIcon className="w-3.5 h-3.5" />
                                        <span>{creating ? 'Generating...' : 'Generate Public Share Link'}</span>
                                    </button>
                                </div>
                            </div>

                            {/* Active Share Links List */}
                            <div className="space-y-2">
                                <h4 className="font-bold uppercase text-[10px] tracking-wider text-slate-400">
                                    Active Share Links ({activeShares.length})
                                </h4>
                                {activeShares.length === 0 ? (
                                    <p className="text-slate-500 italic py-3">
                                        No active public links yet. Generate one above to share via URL or QR code.
                                    </p>
                                ) : (
                                    activeShares.map((s) => {
                                        const url = `${origin}/shared/event/${s.shareToken}`;
                                        return (
                                            <div
                                                key={s.id}
                                                className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <a
                                                        href={url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="font-mono text-[11px] text-indigo-400 hover:underline truncate flex items-center gap-1"
                                                    >
                                                        <span className="truncate">{url}</span>
                                                        <ExternalLink className="w-3 h-3 shrink-0" />
                                                    </a>
                                                    <p className="text-[10px] text-slate-500 mt-0.5">
                                                        Created {safeFormatDate(s.createdAt, 'dd MMM yyyy')}
                                                        {s.expiresAt ? ` • Expires ${safeFormatDate(s.expiresAt, 'dd MMM yyyy')}` : ' • No Expiry'}
                                                    </p>
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopy(url, s.shareToken)}
                                                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                                                    >
                                                        {copiedToken === s.shareToken ? (
                                                            <Check className="w-3 h-3 text-emerald-400" />
                                                        ) : (
                                                            <Copy className="w-3 h-3" />
                                                        )}
                                                        <span>{copiedToken === s.shareToken ? 'Copied' : 'Copy'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRevoke(s.id)}
                                                        title="Revoke share link"
                                                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                                                    >
                                                        <Trash2 className="w-3 h-3" />
                                                        <span>Revoke</span>
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {/* Right: QR Code Preview */}
                        <div className="lg:col-span-5 p-4 rounded-2xl bg-slate-950/70 border border-slate-800 flex flex-col items-center justify-center space-y-3">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center">
                                Public Statement QR Code
                            </p>
                            <QRCodeGenerator
                                value={latestShareUrl}
                                title={`Expense Statement — ${project?.name}`}
                                subtitle={studio?.name}
                                fileName={`statement-qr-${project?.projectCode || 'event'}`}
                                whatsappText={`View Expense Statement for ${project?.name}: ${latestShareUrl}`}
                                size={180}
                            />
                        </div>
                    </div>
                ) : (
                    <ExpensePDFGenerator
                        studio={studio}
                        project={project}
                        expenses={expenses}
                        summary={summary}
                        publicShareUrl={latestShareUrl}
                        paymentRequest={pendingPaymentRequest}
                    />
                )}
            </div>
        </Modal>
    );
};
