'use client';
import React from 'react';
import { PieChart } from 'lucide-react';
import { formatINR } from '../../utils/currency';

export const ExpenseBreakdownChart = ({ breakdown = [], totalExpenses = 0 }) => {
    if (!breakdown || breakdown.length === 0) {
        return (
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col items-center justify-center min-h-[260px] text-center">
                <PieChart className="w-8 h-8 text-slate-600 mb-2" />
                <p className="text-xs text-slate-400">Add expenses to visualize the category breakdown chart.</p>
            </div>
        );
    }

    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let cumulativePercent = 0;

    return (
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-indigo-400" />
                    <h3 className="text-base font-bold text-white">Expense Breakdown</h3>
                </div>
                <span className="text-xs font-mono font-bold text-rose-400">{formatINR(totalExpenses)}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                {/* Donut Chart */}
                <div className="md:col-span-5 flex justify-center">
                    <div className="relative w-40 h-40">
                        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                            <circle
                                cx="70"
                                cy="70"
                                r={radius}
                                fill="transparent"
                                stroke="rgba(148,163,184,0.15)"
                                strokeWidth="18"
                            />
                            {breakdown.map((item) => {
                                const pct = Number(item.percentage || 0);
                                const dash = (pct / 100) * circumference;
                                const offset = -((cumulativePercent / 100) * circumference);
                                cumulativePercent += pct;
                                return (
                                    <circle
                                        key={item.categoryId || item.categoryName}
                                        cx="70"
                                        cy="70"
                                        r={radius}
                                        fill="transparent"
                                        stroke={item.color || '#6366f1'}
                                        strokeWidth="18"
                                        strokeDasharray={`${dash} ${circumference}`}
                                        strokeDashoffset={offset}
                                    />
                                );
                            })}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Total</span>
                            <span className="text-xs font-extrabold text-white font-mono">
                                {formatINR(totalExpenses, { decimals: 0 })}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Category Legend & Progress Bars */}
                <div className="md:col-span-7 space-y-3">
                    {breakdown.map((item) => (
                        <div key={item.categoryId || item.categoryName} className="space-y-1 text-xs">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 min-w-0">
                                    <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: item.color || '#6366f1' }}
                                    />
                                    <span className="font-medium text-slate-200 truncate">{item.categoryName}</span>
                                    <span className="text-[10px] text-slate-500">({item.count})</span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="font-mono font-bold text-white">{formatINR(item.amount)}</span>
                                    <span className="text-[10px] font-semibold text-slate-400 w-10 text-right">
                                        {item.percentage}%
                                    </span>
                                </div>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                                <div
                                    className="h-full rounded-full transition-all duration-300"
                                    style={{
                                        width: `${item.percentage}%`,
                                        backgroundColor: item.color || '#6366f1',
                                    }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
