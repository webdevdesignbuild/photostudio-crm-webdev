'use client';
import React from 'react';
import { Edit, Trash2, Copy, Paperclip, Calendar } from 'lucide-react';
import Link from 'next/link';
import { safeFormatDate } from '../../utils/date';
import { formatINR } from '../../utils/currency';

export const ExpenseTable = ({
    expenses = [],
    loading = false,
    showProjectColumn = true,
    onEdit,
    onDuplicate,
    onDelete,
}) => {
    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <div className="animate-spin w-7 h-7 border-2 border-indigo-500 border-t-transparent rounded-full" />
            </div>
        );
    }

    if (expenses.length === 0) {
        return (
            <div className="text-center py-12 px-4 text-xs text-slate-400 border border-dashed border-slate-800 rounded-2xl">
                No event expenses recorded yet. Click <strong>+ Add Expense</strong> to start tracking costs.
            </div>
        );
    }

    return (
        <div className="rounded-2xl border border-slate-800 overflow-hidden bg-slate-900/40">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/90 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                        <tr>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3">Expense & Description</th>
                            {showProjectColumn && <th className="px-4 py-3">Project / Event</th>}
                            <th className="px-4 py-3">Method & Paid By</th>
                            <th className="px-4 py-3 text-right">Amount</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 text-slate-200">
                        {expenses.map((exp) => (
                            <tr key={exp.id} className="hover:bg-slate-900/60 transition-colors">
                                <td className="px-4 py-3 whitespace-nowrap text-slate-400">
                                    <div className="flex items-center gap-1.5">
                                        <Calendar className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                        <span>{safeFormatDate(exp.expenseDate, 'dd MMM yyyy')}</span>
                                    </div>
                                </td>

                                <td className="px-4 py-3 whitespace-nowrap">
                                    <span
                                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-slate-700/60 bg-slate-800/60"
                                    >
                                        <span
                                            className="w-2 h-2 rounded-full shrink-0"
                                            style={{ backgroundColor: exp.category?.color || '#6366f1' }}
                                        />
                                        <span>{exp.category?.name || 'Other'}</span>
                                    </span>
                                </td>

                                <td className="px-4 py-3 max-w-[240px]">
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-semibold text-white truncate">{exp.title}</span>
                                        {exp.receiptUrl && (
                                            <a
                                                href={exp.receiptUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                title="View attached receipt"
                                                className="text-indigo-400 hover:text-indigo-300 shrink-0"
                                            >
                                                <Paperclip className="w-3.5 h-3.5" />
                                            </a>
                                        )}
                                    </div>
                                    {exp.description && (
                                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{exp.description}</p>
                                    )}
                                </td>

                                {showProjectColumn && (
                                    <td className="px-4 py-3 whitespace-nowrap">
                                        {exp.project ? (
                                            <div>
                                                <Link
                                                    href={`/projects/${exp.project.id}/financials`}
                                                    className="font-semibold text-indigo-400 hover:underline block truncate max-w-[160px]"
                                                >
                                                    {exp.project.name}
                                                </Link>
                                                <span className="text-[10px] text-slate-500">
                                                    {exp.event?.eventType || exp.project.client?.name || exp.project.projectCode}
                                                </span>
                                            </div>
                                        ) : (
                                            <span className="text-slate-500">—</span>
                                        )}
                                    </td>
                                )}

                                <td className="px-4 py-3 whitespace-nowrap">
                                    <span className="uppercase font-mono text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                        {exp.paymentMethod?.replace('_', ' ')}
                                    </span>
                                    {exp.paidBy && (
                                        <span className="text-[10px] text-slate-400 block mt-0.5">
                                            By: {exp.paidBy}
                                        </span>
                                    )}
                                </td>

                                <td className="px-4 py-3 text-right whitespace-nowrap font-mono font-bold text-rose-400">
                                    {formatINR(exp.amount)}
                                </td>

                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                        {onEdit && (
                                            <button
                                                type="button"
                                                onClick={() => onEdit(exp)}
                                                title="Edit expense"
                                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 transition-colors cursor-pointer"
                                            >
                                                <Edit className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                        {onDuplicate && (
                                            <button
                                                type="button"
                                                onClick={() => onDuplicate(exp)}
                                                title="Duplicate expense"
                                                className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                                            >
                                                <Copy className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                        {onDelete && (
                                            <button
                                                type="button"
                                                onClick={() => onDelete(exp)}
                                                title="Delete expense"
                                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};
