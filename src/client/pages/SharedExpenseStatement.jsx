'use client';
import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Printer, AlertCircle, Calendar, MapPin, Phone, Mail, CheckCircle2, Clock } from 'lucide-react';
import { formatINR } from '../utils/currency';
import { safeFormatDate } from '../utils/date';
import { QRCodeGenerator } from '../components/expenses/QRCodeGenerator';

export const SharedExpenseStatement = () => {
    const { shareToken } = useParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        const fetchStatement = async () => {
            try {
                setLoading(true);
                setError('');
                const res = await fetch(`/api/public/expense/${encodeURIComponent(shareToken)}`);
                const json = await res.json();
                if (!res.ok) {
                    throw new Error(json.error || 'Statement link is unavailable.');
                }
                if (active) setData(json);
            } catch (err) {
                if (active) setError(err.message || 'Unable to load expense statement.');
            } finally {
                if (active) setLoading(false);
            }
        };
        fetchStatement();
        return () => {
            active = false;
        };
    }, [shareToken]);

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
                <div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" />
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans">
                <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                        <AlertCircle className="w-6 h-6" />
                    </div>
                    <h1 className="text-lg font-bold text-slate-900">Statement Unavailable</h1>
                    <p className="text-xs text-slate-600 leading-relaxed">
                        {error || 'This shared expense summary link is invalid, expired, or has been revoked by the photographer.'}
                    </p>
                </div>
            </div>
        );
    }

    const { business, event, expenses, totalExpenses, paymentSummary, paymentQr, visibility } = data;
    const statusLabel = paymentSummary?.paymentStatus === 'paid'
        ? 'Paid'
        : paymentSummary?.paymentStatus === 'partially_paid'
        ? 'Partially Paid'
        : 'Pending';

    return (
        <div className="min-h-screen bg-slate-100 py-6 sm:py-10 px-4 font-sans">
            <div className="max-w-3xl mx-auto space-y-4">
                {/* Print Action Bar */}
                <div className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-sm print:hidden">
                    <span className="text-xs font-semibold text-slate-600">
                        Official Shared Event Expense Statement
                    </span>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print / Save PDF</span>
                    </button>
                </div>

                {/* Printable White Statement Sheet */}
                <div
                    id="printable-statement"
                    className="bg-white text-slate-900 p-6 sm:p-10 rounded-3xl border border-slate-200 shadow-xl space-y-6"
                >
                    {/* Business Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
                        <div className="flex items-center gap-3.5">
                            {business?.logoUrl && (
                                <img
                                    src={business.logoUrl}
                                    alt={business.name}
                                    className="h-14 w-14 object-contain rounded-2xl border border-slate-200 p-1 bg-white shrink-0"
                                />
                            )}
                            <div>
                                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">
                                    {business?.name}
                                </h1>
                                {business?.city && (
                                    <p className="text-xs text-slate-500">{business.city}</p>
                                )}
                                {visibility?.showPhotographerContact && (business?.phone || business?.email) && (
                                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1">
                                        {business.phone && (
                                            <span className="inline-flex items-center gap-1">
                                                <Phone className="w-3 h-3 text-indigo-600" />
                                                {business.phone}
                                            </span>
                                        )}
                                        {business.email && (
                                            <span className="inline-flex items-center gap-1">
                                                <Mail className="w-3 h-3 text-indigo-600" />
                                                {business.email}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="sm:text-right">
                            <span className="inline-block px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase tracking-wider">
                                Event Expense Summary
                            </span>
                            <p className="text-[11px] text-slate-500 mt-1.5">
                                Ref: <strong className="font-mono text-slate-800">{event?.projectCode}</strong>
                            </p>
                        </div>
                    </div>

                    {/* Event Details */}
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Event / Project
                            </span>
                            <h2 className="text-lg font-bold text-slate-950 mt-0.5">{event?.name}</h2>
                            {event?.clientName && (
                                <p className="text-xs text-slate-600 mt-0.5">Client: {event.clientName}</p>
                            )}
                        </div>
                        <div className="text-xs text-slate-600 space-y-1 sm:text-right">
                            <p className="flex sm:justify-end items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                                <strong>{safeFormatDate(event?.eventDate, 'dd MMMM yyyy')}</strong>
                            </p>
                            {event?.venueName && (
                                <p className="flex sm:justify-end items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                                    <span>{event.venueName}</span>
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Expense Breakdown Table */}
                    {visibility?.showExpenseBreakdown && Array.isArray(expenses) && (
                        <div className="space-y-2.5">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Expense Breakdown ({expenses.length})
                            </h3>
                            <div className="overflow-hidden rounded-2xl border border-slate-200">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold border-b border-slate-200">
                                        <tr>
                                            <th className="py-2.5 px-3">Category</th>
                                            <th className="py-2.5 px-3">Description</th>
                                            <th className="py-2.5 px-3 hidden sm:table-cell">Date</th>
                                            <th className="py-2.5 px-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {expenses.map((exp) => (
                                            <tr key={exp.id}>
                                                <td className="py-2.5 px-3 font-semibold text-slate-900">
                                                    {exp.categoryName}
                                                </td>
                                                <td className="py-2.5 px-3 text-slate-700">
                                                    <span className="font-medium text-slate-900">{exp.title}</span>
                                                    {exp.description && (
                                                        <span className="block text-[11px] text-slate-500">{exp.description}</span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3 text-slate-500 hidden sm:table-cell whitespace-nowrap">
                                                    {safeFormatDate(exp.expenseDate, 'dd MMM yyyy')}
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                                                    {formatINR(exp.amount)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Total Expenses + Client Payment Summary */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {visibility?.showTotalAmount && totalExpenses !== undefined && (
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Total Event Expenses
                                </span>
                                <p className="text-2xl font-black text-slate-950 font-mono mt-2">
                                    {formatINR(totalExpenses)}
                                </p>
                            </div>
                        )}

                        {visibility?.showClientPaymentDetails && paymentSummary && (
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        Payment Summary
                                    </span>
                                    <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                            paymentSummary.paymentStatus === 'paid'
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : 'bg-amber-100 text-amber-800'
                                        }`}
                                    >
                                        {paymentSummary.paymentStatus === 'paid' ? (
                                            <CheckCircle2 className="w-3 h-3" />
                                        ) : (
                                            <Clock className="w-3 h-3" />
                                        )}
                                        {statusLabel}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Total Amount:</span>
                                    <span className="font-mono font-bold text-slate-900">
                                        {formatINR(paymentSummary.totalAmount)}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Amount Paid:</span>
                                    <span className="font-mono font-bold text-emerald-700">
                                        {formatINR(paymentSummary.amountReceived)}
                                    </span>
                                </div>
                                <div className="flex justify-between pt-1 border-t border-slate-200">
                                    <span className="font-bold text-slate-800">Pending Balance:</span>
                                    <span className="font-mono font-bold text-amber-700">
                                        {formatINR(paymentSummary.pendingAmount)}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* UPI Payment QR Code (if enabled and pending) */}
                    {paymentQr?.upiUri && (
                        <div className="p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                            <div className="space-y-1 text-center sm:text-left">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                                    Pay via UPI QR Code
                                </span>
                                <h4 className="text-base font-bold text-slate-950">
                                    Amount Due: {formatINR(paymentQr.amount)}
                                </h4>
                                <p className="text-xs text-slate-600">
                                    Payee: <strong>{paymentQr.payeeName}</strong> • UPI ID:{' '}
                                    <span className="font-mono">{paymentQr.upiId}</span>
                                </p>
                                <a
                                    href={paymentQr.upiUri}
                                    className="inline-block mt-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 print:hidden"
                                >
                                    Open in UPI App
                                </a>
                            </div>

                            <QRCodeGenerator
                                value={paymentQr.upiUri}
                                title={`Pay ${paymentQr.payeeName} (${formatINR(paymentQr.amount)})`}
                                fileName={`upi-pay-${event?.projectCode || 'event'}`}
                                size={150}
                                compact
                            />
                        </div>
                    )}

                    <div className="pt-4 border-t border-slate-200 text-center text-[11px] text-slate-400">
                        Powered by PhotoStudio OS • Statement Ref: {data.shareToken}
                    </div>
                </div>
            </div>
        </div>
    );
};
