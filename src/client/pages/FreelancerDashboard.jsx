'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
    Users,
    Calendar,
    CheckCircle2,
    TrendingUp,
    Wallet,
    Clock,
    IndianRupee,
    Plus,
    ArrowUpRight,
    QrCode,
    Sparkles,
    MessageSquare,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { safeFormatDate } from '../utils/date';
import { formatINR } from '../utils/currency';
import { ExpenseForm } from '../components/expenses/ExpenseForm';

export const FreelancerDashboard = () => {
    const { activeStudio } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [projects, setProjects] = useState([]);
    const [categories, setCategories] = useState([]);
    const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);

    const fetchDashboard = async () => {
        try {
            setLoading(true);
            const res = await api.get('/reports/freelancer-dashboard');
            setData(res);
        } catch (err) {
            console.error('Failed to load freelancer dashboard:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenQuickExpense = async () => {
        try {
            const [projRes, catRes] = await Promise.all([
                api.get('/projects?limit=100'),
                api.get('/expenses/categories'),
            ]);
            setProjects(projRes?.data || []);
            setCategories(Array.isArray(catRes) ? catRes : []);
            setIsExpenseModalOpen(true);
        } catch (err) {
            console.error('Failed to load expense modal dependencies:', err);
        }
    };

    useEffect(() => {
        fetchDashboard();
    }, [activeStudio]);

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[50vh]">
                <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
            </div>
        );
    }

    const {
        metrics = {},
        upcomingShoots = [],
        recentBookings = [],
        recentExpenses = [],
        pendingPaymentsList = [],
        recentEnquiries = [],
        monthlyTrend = [],
    } = data || {};

    const maxChartVal = Math.max(
        1,
        ...monthlyTrend.flatMap((m) => [Number(m.revenue || 0), Number(m.expenses || 0)])
    );

    const statCards = [
        {
            label: 'Total Clients',
            value: metrics.totalClients || 0,
            sub: 'Active client contacts',
            icon: Users,
            color: 'text-indigo-400',
            isCurrency: false,
        },
        {
            label: 'Total Bookings',
            value: metrics.totalBookings || 0,
            sub: 'Projects & shoots',
            icon: Calendar,
            color: 'text-sky-400',
            isCurrency: false,
        },
        {
            label: 'Upcoming Events',
            value: metrics.upcomingEvents || 0,
            sub: 'Scheduled shoots',
            icon: Clock,
            color: 'text-purple-400',
            isCurrency: false,
        },
        {
            label: 'Completed Events',
            value: metrics.completedEvents || 0,
            sub: 'Wrapped & delivered',
            icon: CheckCircle2,
            color: 'text-emerald-400',
            isCurrency: false,
        },
        {
            label: 'Monthly Revenue',
            value: formatINR(metrics.monthlyRevenue || 0, { decimals: 0 }),
            sub: 'Confirmed receipts this month',
            icon: IndianRupee,
            color: 'text-emerald-400',
            isCurrency: true,
        },
        {
            label: 'Monthly Expenses',
            value: formatINR(metrics.monthlyExpenses || 0, { decimals: 0 }),
            sub: 'Shoot costs this month',
            icon: Wallet,
            color: 'text-rose-400',
            isCurrency: true,
        },
        {
            label: 'Pending Payments',
            value: formatINR(metrics.pendingPayments || 0, { decimals: 0 }),
            sub: 'Receivable balance',
            icon: Clock,
            color: 'text-amber-400',
            isCurrency: true,
        },
        {
            label: 'Total Profit',
            value: formatINR(metrics.totalProfit || 0, { decimals: 0 }),
            sub: 'All-time net profit',
            icon: TrendingUp,
            color: (metrics.totalProfit || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400',
            isCurrency: true,
        },
    ];

    return (
        <div className="space-y-8 font-sans">
            {/* Freelancer Header Banner */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 rounded-2xl border border-slate-800">
                <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <h1 className="text-2xl font-bold text-white tracking-tight">
                            {activeStudio?.studioName || 'Freelancer Workspace'}
                        </h1>
                        <Badge variant="indigo" size="sm">
                            Freelancer Mode
                        </Badge>
                    </div>
                    <p className="text-sm text-slate-400 mt-1">
                        Track upcoming shoots, event expenses, UPI payments, and net profit in one clean workspace.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={handleOpenQuickExpense}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 shadow-lg shadow-indigo-600/25 cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add Expense</span>
                    </button>
                    <Link
                        href="/projects"
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition-colors"
                    >
                        <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                        <span>New Booking</span>
                    </Link>
                    <Link
                        href="/payment-requests"
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition-colors"
                    >
                        <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                        <span>UPI Request</span>
                    </Link>
                </div>
            </div>

            {/* 8 Key Freelancer Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div key={card.label} className="glass-card p-5 rounded-2xl border border-slate-800/80">
                            <div className="flex items-center justify-between text-slate-400 mb-2">
                                <span className="text-xs font-semibold uppercase tracking-wider">{card.label}</span>
                                <Icon className={`w-4 h-4 ${card.color}`} />
                            </div>
                            <p className={`text-2xl font-bold ${card.isCurrency ? `${card.color} font-mono` : 'text-white'}`}>
                                {card.value}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">{card.sub}</p>
                        </div>
                    );
                })}
            </div>

            {/* Monthly Revenue vs Expenses Chart + Pending Payments */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 glass-panel p-6 rounded-2xl border border-slate-800 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-white flex items-center gap-2">
                                <TrendingUp className="w-4 h-4 text-indigo-400" />
                                Monthly Revenue vs Expenses (Last 6 Months)
                            </h2>
                            <p className="text-xs text-slate-400">Cash collected vs recorded shoot expenses</p>
                        </div>
                        <div className="flex items-center gap-4 text-[11px]">
                            <span className="flex items-center gap-1.5 text-slate-300">
                                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                                Revenue
                            </span>
                            <span className="flex items-center gap-1.5 text-slate-300">
                                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
                                Expenses
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-6 gap-3 items-end h-48 pt-4 border-b border-slate-800 pb-2">
                        {monthlyTrend.map((m) => {
                            const revHeight = Math.max(4, Math.round((Number(m.revenue || 0) / maxChartVal) * 100));
                            const expHeight = Math.max(4, Math.round((Number(m.expenses || 0) / maxChartVal) * 100));
                            return (
                                <div key={m.monthKey} className="flex flex-col items-center h-full justify-end gap-2 group">
                                    <div className="flex items-end gap-1.5 w-full justify-center h-36">
                                        <div
                                            title={`Revenue (${m.monthLabel}): ${formatINR(m.revenue)}`}
                                            className="w-4 sm:w-5 rounded-t-md bg-emerald-500/90 hover:bg-emerald-400 transition-all"
                                            style={{ height: `${m.revenue > 0 ? revHeight : 4}%` }}
                                        />
                                        <div
                                            title={`Expenses (${m.monthLabel}): ${formatINR(m.expenses)}`}
                                            className="w-4 sm:w-5 rounded-t-md bg-rose-500/90 hover:bg-rose-400 transition-all"
                                            style={{ height: `${m.expenses > 0 ? expHeight : 4}%` }}
                                        />
                                    </div>
                                    <span className="text-[11px] font-semibold text-slate-400">{m.shortMonth}</span>
                                </div>
                            );
                        })}
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-center text-xs">
                        <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                            <span className="text-[10px] text-slate-400 uppercase block">This Month Revenue</span>
                            <span className="font-mono font-bold text-emerald-400">
                                {formatINR(metrics.monthlyRevenue || 0, { decimals: 0 })}
                            </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                            <span className="text-[10px] text-slate-400 uppercase block">This Month Expenses</span>
                            <span className="font-mono font-bold text-rose-400">
                                {formatINR(metrics.monthlyExpenses || 0, { decimals: 0 })}
                            </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                            <span className="text-[10px] text-slate-400 uppercase block">This Month Net</span>
                            <span className={`font-mono font-bold ${(metrics.monthlyProfit || 0) >= 0 ? 'text-indigo-400' : 'text-rose-400'}`}>
                                {formatINR(metrics.monthlyProfit || 0, { decimals: 0 })}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Pending Payments */}
                <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-white flex items-center gap-2">
                            <Clock className="w-4 h-4 text-amber-400" />
                            Pending Payments
                        </h2>
                        <Link href="/payment-requests" className="text-xs text-indigo-400 hover:underline flex items-center gap-0.5">
                            Collect <ArrowUpRight className="w-3 h-3" />
                        </Link>
                    </div>

                    {pendingPaymentsList.length === 0 ? (
                        <p className="text-xs text-slate-400 py-8 text-center">All client payments are settled!</p>
                    ) : (
                        <div className="space-y-2.5">
                            {pendingPaymentsList.slice(0, 5).map((item) => (
                                <Link
                                    key={item.projectId}
                                    href={`/projects/${item.projectId}/financials`}
                                    className="block p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 transition-colors text-xs"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-white truncate">{item.projectName}</span>
                                        <span className="font-mono font-bold text-amber-400 shrink-0">
                                            {formatINR(item.pendingAmount, { decimals: 0 })}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                                        <span>{item.clientName}</span>
                                        <span>{safeFormatDate(item.eventDate, 'dd MMM yyyy')}</span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Upcoming Shoots, Recent Bookings, Recent Expenses & Enquiries */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Upcoming Shoots */}
                <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-white flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-indigo-400" />
                            Upcoming Shoots
                        </h2>
                        <Link href="/calendar" className="text-xs text-indigo-400 hover:underline">
                            Calendar →
                        </Link>
                    </div>

                    {upcomingShoots.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">No shoots scheduled in the next 30 days.</p>
                    ) : (
                        <div className="space-y-2.5">
                            {upcomingShoots.slice(0, 5).map((evt) => (
                                <Link
                                    key={evt.id}
                                    href={`/projects/${evt.projectId}/financials`}
                                    className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-indigo-500/40 transition-colors text-xs"
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-white truncate">{evt.project?.name}</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {evt.eventType} • {evt.venueName || 'Venue TBD'}
                                        </p>
                                    </div>
                                    <div className="text-right shrink-0 ml-3">
                                        <span className="font-semibold text-indigo-400 block">
                                            {safeFormatDate(evt.eventDate, 'dd MMM yyyy')}
                                        </span>
                                        {evt.startTime && (
                                            <span className="text-[10px] text-slate-500">{evt.startTime}</span>
                                        )}
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>

                {/* Recent Expenses */}
                <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-white flex items-center gap-2">
                            <Wallet className="w-4 h-4 text-rose-400" />
                            Recent Expenses
                        </h2>
                        <Link href="/expenses" className="text-xs text-indigo-400 hover:underline">
                            All Expenses →
                        </Link>
                    </div>

                    {recentExpenses.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">
                            No expenses recorded yet. Track shoot expenses to compute exact profit.
                        </p>
                    ) : (
                        <div className="space-y-2.5">
                            {recentExpenses.slice(0, 5).map((exp) => (
                                <Link
                                    key={exp.id}
                                    href={`/projects/${exp.projectId}/financials`}
                                    className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-rose-500/40 transition-colors text-xs"
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-white truncate">{exp.title}</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {exp.categoryName} • {exp.projectName}
                                        </p>
                                    </div>
                                    <div className="text-right shrink-0 ml-3">
                                        <span className="font-mono font-bold text-rose-400 block">
                                            {formatINR(exp.amount)}
                                        </span>
                                        <span className="text-[10px] text-slate-500">
                                            {safeFormatDate(exp.expenseDate, 'dd MMM')}
                                        </span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>

                {/* Recent Bookings */}
                <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-white flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-emerald-400" />
                            Recent Bookings
                        </h2>
                        <Link href="/projects" className="text-xs text-indigo-400 hover:underline">
                            Projects →
                        </Link>
                    </div>

                    {recentBookings.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">No confirmed bookings yet.</p>
                    ) : (
                        <div className="space-y-2.5">
                            {recentBookings.slice(0, 5).map((b) => (
                                <Link
                                    key={b.id}
                                    href={`/projects/${b.id}/financials`}
                                    className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-indigo-500/40 transition-colors text-xs"
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-white truncate">{b.name}</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {b.clientName} • {safeFormatDate(b.eventDate, 'dd MMM yyyy')}
                                        </p>
                                    </div>
                                    <div className="text-right shrink-0 ml-3">
                                        <span className="font-mono font-bold text-white block">
                                            {formatINR(b.quotedAmount, { decimals: 0 })}
                                        </span>
                                        <Badge variant="info" size="sm">
                                            {b.status.replace('_', ' ')}
                                        </Badge>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>

                {/* Recent Client Enquiries */}
                <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-white flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-purple-400" />
                            Recent Client Enquiries
                        </h2>
                        <Link href="/clients" className="text-xs text-indigo-400 hover:underline">
                            Clients →
                        </Link>
                    </div>

                    {recentEnquiries.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">No open enquiries or pending quotes.</p>
                    ) : (
                        <div className="space-y-2.5">
                            {recentEnquiries.slice(0, 5).map((enq) => (
                                <Link
                                    key={enq.id}
                                    href={`/projects/${enq.id}`}
                                    className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-purple-500/40 transition-colors text-xs"
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-white truncate">{enq.name}</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {enq.clientName} {enq.clientPhone ? `• ${enq.clientPhone}` : ''}
                                        </p>
                                    </div>
                                    <div className="text-right shrink-0 ml-3">
                                        <Badge variant="purple" size="sm">
                                            {enq.status}
                                        </Badge>
                                        <span className="text-[10px] text-slate-500 block mt-1">
                                            {formatINR(enq.quotedAmount, { decimals: 0 })}
                                        </span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <ExpenseForm
                isOpen={isExpenseModalOpen}
                onClose={() => setIsExpenseModalOpen(false)}
                onSuccess={fetchDashboard}
                projects={projects}
                categories={categories}
                onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
            />
        </div>
    );
};
