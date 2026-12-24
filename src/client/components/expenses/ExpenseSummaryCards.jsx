'use client';
import React from 'react';
import { TrendingUp, Wallet, IndianRupee, CheckCircle2, Clock } from 'lucide-react';
import { formatINR } from '../../utils/currency';

export const ExpenseSummaryCards = ({ summary }) => {
    const {
        totalRevenue = 0,
        totalExpenses = 0,
        netProfit = 0,
        profitMargin = 0,
        paymentReceived = 0,
        paymentPending = 0,
        expenseCount = 0,
    } = summary || {};

    const isProfitable = netProfit >= 0;

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="glass-card p-5 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Total Revenue</span>
                    <IndianRupee className="w-4 h-4 text-indigo-400" />
                </div>
                <p className="text-xl font-bold text-white font-mono">{formatINR(totalRevenue)}</p>
                <p className="text-[11px] text-slate-500 mt-1">Client package / invoiced</p>
            </div>

            <div className="glass-card p-5 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Total Expenses</span>
                    <Wallet className="w-4 h-4 text-rose-400" />
                </div>
                <p className="text-xl font-bold text-rose-400 font-mono">{formatINR(totalExpenses)}</p>
                <p className="text-[11px] text-slate-500 mt-1">{expenseCount} expense entries</p>
            </div>

            <div className="glass-card p-5 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Net Profit</span>
                    <TrendingUp className={`w-4 h-4 ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`} />
                </div>
                <p className={`text-xl font-bold font-mono ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formatINR(netProfit)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">Margin: {profitMargin}%</p>
            </div>

            <div className="glass-card p-5 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Payment Received</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-xl font-bold text-emerald-400 font-mono">{formatINR(paymentReceived)}</p>
                <p className="text-[11px] text-slate-500 mt-1">Confirmed client receipts</p>
            </div>

            <div className="glass-card p-5 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Payment Pending</span>
                    <Clock className="w-4 h-4 text-amber-400" />
                </div>
                <p className="text-xl font-bold text-amber-400 font-mono">{formatINR(paymentPending)}</p>
                <p className="text-[11px] text-slate-500 mt-1">Balance receivable</p>
            </div>
        </div>
    );
};
