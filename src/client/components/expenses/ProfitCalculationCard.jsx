'use client';
import React from 'react';
import { Calculator, TrendingUp, ArrowRight } from 'lucide-react';
import { formatINR } from '../../utils/currency';

export const ProfitCalculationCard = ({ summary }) => {
    const {
        totalRevenue = 0,
        totalExpenses = 0,
        netProfit = 0,
        profitMargin = 0,
        paymentReceived = 0,
        paymentPending = 0,
    } = summary || {};

    const isProfitable = netProfit >= 0;
    const expenseRatio = totalRevenue > 0 ? Math.min(100, Math.round((totalExpenses / totalRevenue) * 100)) : 0;

    return (
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                    <Calculator className="w-5 h-5 text-emerald-400" />
                    <h3 className="text-base font-bold text-white">Net Profit Calculation</h3>
                </div>
                <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        isProfitable
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                    }`}
                >
                    {profitMargin}% Margin
                </span>
            </div>

            <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-400">Total Client Revenue</span>
                    <span className="font-mono font-bold text-white">{formatINR(totalRevenue)}</span>
                </div>
                <div className="flex items-center justify-between py-1.5 text-slate-400 text-[11px] pl-3 border-l-2 border-slate-700">
                    <span>Amount Received</span>
                    <span className="font-mono text-emerald-400 font-semibold">{formatINR(paymentReceived)}</span>
                </div>
                <div className="flex items-center justify-between py-1.5 text-slate-400 text-[11px] pl-3 border-l-2 border-slate-700">
                    <span>Pending Balance</span>
                    <span className="font-mono text-amber-400 font-semibold">{formatINR(paymentPending)}</span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-t border-slate-800 pt-2.5">
                    <span className="text-slate-400">Less: Total Event Expenses</span>
                    <span className="font-mono font-bold text-rose-400">- {formatINR(totalExpenses)}</span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
                    <span className="font-bold text-sm text-white flex items-center gap-1.5">
                        <TrendingUp className={`w-4 h-4 ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`} />
                        NET PROFIT
                    </span>
                    <span className={`font-mono font-black text-lg ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {formatINR(netProfit)}
                    </span>
                </div>
            </div>

            {totalRevenue > 0 && (
                <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between text-[11px] text-slate-400">
                        <span>Cost Ratio ({expenseRatio}%)</span>
                        <span>Profit Share ({Math.max(0, 100 - expenseRatio)}%)</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-emerald-500/25 overflow-hidden flex">
                        <div
                            className="h-full bg-rose-500 transition-all duration-300"
                            style={{ width: `${expenseRatio}%` }}
                        />
                        <div
                            className="h-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${Math.max(0, 100 - expenseRatio)}%` }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
};
