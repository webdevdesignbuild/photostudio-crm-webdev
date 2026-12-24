'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
    Calendar,
    AlertCircle,
    Clock,
    TrendingUp,
    Receipt,
    Users,
    Camera,
    ArrowUpRight,
    BellRing,
    CheckCircle2,
    AlertTriangle,
    Search,
    ChevronDown,
    ChevronRight,
    MapPin,
    ExternalLink,
    RotateCcw,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { format } from 'date-fns';
import { safeFormatDate } from '../utils/date';
import Link from 'next/link';

export const Dashboard = () => {
    const { activeStudio, activeRole } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [evaluatingReminders, setEvaluatingReminders] = useState(false);
    const [reminderStatus, setReminderStatus] = useState(null);

    // Upcoming Shoots Table Filters & Collapsible State
    const [shootSearch, setShootSearch] = useState('');
    const [shootTypeFilter, setShootTypeFilter] = useState('all');
    const [expandedShoots, setExpandedShoots] = useState(new Set());

    const fetchDashboard = async () => {
        try {
            setLoading(true);
            const res = await api.get('/reports/dashboard');
            setData(res);
        } catch (err) {
            console.error('Failed to load dashboard metrics:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboard();
    }, [activeStudio]);

    const handleRunReminders = async () => {
        try {
            setEvaluatingReminders(true);
            setReminderStatus('Evaluating invoices and rules...');
            const res = await api.post('/reminders/run-now');
            setReminderStatus(
                `Completed: ${res.result.sentReminders} reminders sent, ${res.result.skippedReminders} skipped.`
            );
            setTimeout(() => setReminderStatus(null), 5000);
            fetchDashboard();
        } catch (err) {
            setReminderStatus(`Error: ${err.message}`);
        } finally {
            setEvaluatingReminders(false);
        }
    };

    const {
        metrics = {},
        upcomingEvents = [],
        unassignedEvents = [],
        pendingEditing = [],
        overdueInvoicesList = [],
        assetStats = {},
    } = data || {};

    const isFinancialRole = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);

    // Filter upcoming shoots
    const filteredUpcomingShoots = useMemo(() => {
        let list = [...upcomingEvents];

        if (shootTypeFilter !== 'all') {
            list = list.filter((e) => e.eventType?.toLowerCase().includes(shootTypeFilter.toLowerCase()));
        }

        if (shootSearch) {
            const q = shootSearch.toLowerCase();
            list = list.filter(
                (e) =>
                    e.project?.name?.toLowerCase().includes(q) ||
                    e.project?.client?.name?.toLowerCase().includes(q) ||
                    e.eventType?.toLowerCase().includes(q) ||
                    e.venueName?.toLowerCase().includes(q)
            );
        }

        return list;
    }, [upcomingEvents, shootTypeFilter, shootSearch]);

    const toggleShootRow = (id) => {
        setExpandedShoots((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[50vh]">
                <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
            </div>
        );
    }

    return (
        <div className="space-y-8 font-sans">
            {/* Welcome & Studio Banner */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 rounded-2xl border border-slate-800">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-2xl font-bold text-white tracking-tight">
                            {activeStudio ? activeStudio.studioName : 'Studio Dashboard'}
                        </h1>
                        <Badge variant="indigo" size="sm">
                            Live Operations
                        </Badge>
                    </div>
                    <p className="text-sm text-slate-400 mt-1">
                        Overview of upcoming shoots, asset allocation, post-production pipeline and financials.
                    </p>
                </div>

                {isFinancialRole && (
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleRunReminders}
                            disabled={evaluatingReminders}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 transition-all shadow-lg shadow-indigo-600/30 disabled:opacity-50 cursor-pointer"
                        >
                            <BellRing className="w-4 h-4" />
                            {evaluatingReminders ? 'Evaluating...' : 'Run Reminder Engine'}
                        </button>
                    </div>
                )}
            </div>

            {reminderStatus && (
                <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300 text-xs flex items-center justify-between animate-fadeIn">
                    <span>{reminderStatus}</span>
                </div>
            )}

            {/* Metrics Row (Filtered by permissions) */}
            {isFinancialRole && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
                        <div className="flex items-center justify-between text-slate-400 mb-2">
                            <span className="text-xs font-semibold uppercase tracking-wider">Total Bookings</span>
                            <Calendar className="w-4 h-4 text-indigo-400" />
                        </div>
                        <p className="text-2xl font-bold text-white">{metrics?.totalBookings || 0}</p>
                        <p className="text-[11px] text-slate-400 mt-1">Projects across all stages</p>
                    </div>

                    <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
                        <div className="flex items-center justify-between text-slate-400 mb-2">
                            <span className="text-xs font-semibold uppercase tracking-wider">Expected Revenue</span>
                            <TrendingUp className="w-4 h-4 text-sky-400" />
                        </div>
                        <p className="text-2xl font-bold text-white">
                            ₹{(metrics?.expectedRevenue || 0).toLocaleString('en-IN')}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">Total invoiced value</p>
                    </div>

                    <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
                        <div className="flex items-center justify-between text-slate-400 mb-2">
                            <span className="text-xs font-semibold uppercase tracking-wider">Collected</span>
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        </div>
                        <p className="text-2xl font-bold text-emerald-400">
                            ₹{(metrics?.collectedPayments || 0).toLocaleString('en-IN')}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">Confirmed ledger receipts</p>
                    </div>

                    <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
                        <div className="flex items-center justify-between text-slate-400 mb-2">
                            <span className="text-xs font-semibold uppercase tracking-wider">Outstanding</span>
                            <Receipt className="w-4 h-4 text-indigo-400" />
                        </div>
                        <p className="text-2xl font-bold text-indigo-400">
                            ₹{(metrics?.outstandingBalance || 0).toLocaleString('en-IN')}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">Remaining to collect</p>
                    </div>

                    <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
                        <div className="flex items-center justify-between text-slate-400 mb-2">
                            <span className="text-xs font-semibold uppercase tracking-wider">Overdue</span>
                            <AlertTriangle className="w-4 h-4 text-rose-400" />
                        </div>
                        <p className="text-2xl font-bold text-rose-400">
                            ₹{(metrics?.overdueAmount || 0).toLocaleString('en-IN')}
                        </p>
                        <p className="text-[11px] text-rose-400/80 mt-1">Past payment due date</p>
                    </div>
                </div>
            )}

            {/* Main Grid: Upcoming Shoots & Action Items */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left 2 Cols: Upcoming Shoots Data Table */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-indigo-400" />
                                <h2 className="text-lg font-semibold text-white">Upcoming Shoots (Next 30 Days)</h2>
                            </div>
                            <Link href="/calendar" className="text-xs text-indigo-400 hover:underline flex items-center gap-1">
                                View Calendar <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        {/* Search & Filter Toolbar */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div className="relative sm:col-span-2">
                                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                                <input
                                    type="text"
                                    placeholder="Filter upcoming shoots by project or client..."
                                    value={shootSearch}
                                    onChange={(e) => setShootSearch(e.target.value)}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                                />
                            </div>

                            <select
                                value={shootTypeFilter}
                                onChange={(e) => setShootTypeFilter(e.target.value)}
                                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                            >
                                <option value="all">All Shoot Types</option>
                                <option value="wedding">Wedding / Ceremony</option>
                                <option value="reception">Reception</option>
                                <option value="sangeet">Sangeet / Mehendi</option>
                                <option value="haldi">Haldi</option>
                                <option value="pre-wedding">Pre-Wedding</option>
                            </select>
                        </div>

                        {/* Data Table */}
                        {filteredUpcomingShoots.length === 0 ? (
                            <p className="text-xs text-slate-400 py-6 text-center">
                                No shoots scheduled matching criteria in the next 30 days.
                            </p>
                        ) : (
                            <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-900/40">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-100/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider select-none">
                                            <tr>
                                                <th className="w-8 px-2 py-3 text-center"></th>
                                                <th className="px-3.5 py-3">Date & Time</th>
                                                <th className="px-3.5 py-3">Shoot Event</th>
                                                <th className="px-3.5 py-3">Project & Client</th>
                                                <th className="px-3.5 py-3">Venue</th>
                                                <th className="px-3.5 py-3 text-center">Crew</th>
                                                <th className="px-3.5 py-3 text-center">Gear</th>
                                                <th className="px-3.5 py-3 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-slate-700 dark:text-slate-200">
                                            {filteredUpcomingShoots.map((evt) => {
                                                const isExpanded = expandedShoots.has(evt.id);
                                                const team = evt.projectTeam || [];
                                                const gear = evt.assetAllocations || [];

                                                return (
                                                    <React.Fragment key={evt.id}>
                                                        <tr
                                                            onClick={() => toggleShootRow(evt.id)}
                                                            className={`transition-colors cursor-pointer group ${
                                                                isExpanded ? 'bg-indigo-50/80 dark:bg-indigo-950/20' : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                                                            }`}
                                                        >
                                                            <td className="px-2 py-3 text-center">
                                                                <button
                                                                    type="button"
                                                                    aria-label="Expand shoot details"
                                                                    className="p-1 rounded text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                                >
                                                                    {isExpanded ? (
                                                                        <ChevronDown className="w-3.5 h-3.5 text-indigo-400" />
                                                                    ) : (
                                                                        <ChevronRight className="w-3.5 h-3.5" />
                                                                    )}
                                                                </button>
                                                            </td>

                                                            <td className="px-3.5 py-3 whitespace-nowrap">
                                                                <div className="font-semibold text-indigo-300">
                                                                    {safeFormatDate(evt.eventDate, 'dd MMM yyyy')}
                                                                </div>
                                                                {evt.startTime && (
                                                                    <div className="text-[10px] text-slate-400">
                                                                        {evt.startTime}
                                                                    </div>
                                                                )}
                                                            </td>

                                                            <td className="px-3.5 py-3 whitespace-nowrap">
                                                                <Badge variant="info" size="sm">
                                                                    {evt.eventType}
                                                                </Badge>
                                                            </td>

                                                            <td className="px-3.5 py-3">
                                                                <div className="font-bold text-slate-900 dark:text-white truncate max-w-[160px]">
                                                                    {evt.project?.name}
                                                                </div>
                                                                <div className="text-[10px] text-slate-400">
                                                                    {evt.project?.client?.name}
                                                                </div>
                                                            </td>

                                                            <td className="px-3.5 py-3 truncate max-w-[130px] text-slate-300">
                                                                {evt.venueName || 'Venue TBD'}
                                                            </td>

                                                            <td className="px-3.5 py-3 text-center whitespace-nowrap">
                                                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300">
                                                                    <Users className="w-3 h-3 text-slate-400" />
                                                                    {team.length}
                                                                </span>
                                                            </td>

                                                            <td className="px-3.5 py-3 text-center whitespace-nowrap">
                                                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300">
                                                                    <Camera className="w-3 h-3 text-slate-400" />
                                                                    {gear.length}
                                                                </span>
                                                            </td>

                                                            <td className="px-3.5 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                                <Link
                                                                    href={`/projects/${evt.projectId}`}
                                                                    className="px-2 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-[10px] font-semibold transition-all inline-flex items-center gap-1"
                                                                >
                                                                    <span>Open</span>
                                                                    <ExternalLink className="w-2.5 h-2.5" />
                                                                </Link>
                                                            </td>
                                                        </tr>

                                                        {/* Collapsible Sub-Row */}
                                                        {isExpanded && (
                                                            <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                                <td colSpan={8} className="px-5 py-4">
                                                                    <div className="space-y-3 text-xs">
                                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                                            {/* Team Roster */}
                                                                            <div className="p-3 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
                                                                                <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider block mb-1">
                                                                                    Assigned Crew Roster ({team.length})
                                                                                </span>
                                                                                {team.length === 0 ? (
                                                                                    <p className="text-slate-500 italic text-[11px]">No staff allocated</p>
                                                                                ) : (
                                                                                    <div className="space-y-1">
                                                                                        {team.map((t) => (
                                                                                            <div key={t.id} className="flex justify-between items-center text-[11px]">
                                                                                                <span className="text-white font-medium">{t.staffProfile?.name || 'Crew'}</span>
                                                                                                <span className="text-slate-400 capitalize">{t.role?.replace('_', ' ')}</span>
                                                                                            </div>
                                                                                        ))}
                                                                                    </div>
                                                                                )}
                                                                            </div>

                                                                            {/* Venue & Location */}
                                                                            <div className="p-3 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-sm">
                                                                                <span className="text-[10px] uppercase font-bold text-sky-400 tracking-wider block mb-1">
                                                                                    Venue & Call-Time Details
                                                                                </span>
                                                                                <p className="font-semibold text-white">{evt.venueName || 'Venue TBD'}</p>
                                                                                {evt.venueAddress && (
                                                                                    <p className="text-slate-400 text-[11px] mt-0.5">{evt.venueAddress}</p>
                                                                                )}
                                                                                <div className="mt-2">
                                                                                    <Link
                                                                                        href={`/projects/${evt.projectId}`}
                                                                                        className="text-[11px] text-indigo-400 hover:underline flex items-center gap-1"
                                                                                    >
                                                                                        Manage Crew & Equipment on Project Page →
                                                                                    </Link>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        )}
                                                    </React.Fragment>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Attention Shoots Table (Missing Crew or Gear) */}
                    {unassignedEvents?.length > 0 && (
                        <div className="glass-panel p-6 rounded-2xl border border-orange-500/20 bg-orange-500/5 space-y-3">
                            <div className="flex items-center gap-2">
                                <AlertCircle className="w-5 h-5 text-orange-400" />
                                <h3 className="text-base font-semibold text-white">
                                    Shoots Requiring Staff or Gear Allocation ({unassignedEvents.length})
                                </h3>
                            </div>
                            <p className="text-xs text-slate-400">
                                Scheduled shoot events with unassigned crew members or unreserved equipment.
                            </p>

                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/70 shadow-sm">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                        <tr>
                                            <th className="px-3.5 py-2">Shoot Project</th>
                                            <th className="px-3.5 py-2">Event</th>
                                            <th className="px-3.5 py-2">Date</th>
                                            <th className="px-3.5 py-2 text-center">Crew</th>
                                            <th className="px-3.5 py-2 text-center">Gear</th>
                                            <th className="px-3.5 py-2 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                                        {unassignedEvents.map((evt) => (
                                            <tr key={evt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                                                    {evt.project?.name}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-orange-300">
                                                    {evt.eventType}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-slate-400 whitespace-nowrap">
                                                    {safeFormatDate(evt.eventDate, 'dd MMM yyyy')}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-center font-bold text-white">
                                                    {evt.projectTeam?.length || 0}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-center font-bold text-white">
                                                    {evt.assetAllocations?.length || 0}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                    <Link
                                                        href={`/projects/${evt.projectId}`}
                                                        className="px-2.5 py-1 bg-orange-500/20 hover:bg-orange-500 text-orange-300 hover:text-slate-950 rounded font-semibold text-[11px] transition-all"
                                                    >
                                                        Allocate Roster
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>

                {/* Right 1 Col: Pipeline & Gear Status */}
                <div className="space-y-6">
                    {/* Post-Production & Editing Pipeline */}
                    <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Clock className="w-5 h-5 text-purple-400" />
                                <h3 className="text-base font-semibold text-white">Editing & Delivery</h3>
                            </div>
                            <Link href="/galleries" className="text-xs text-purple-400 hover:underline">
                                Galleries →
                            </Link>
                        </div>

                        {pendingEditing.length === 0 ? (
                            <p className="text-xs text-slate-400 py-4 text-center">No projects awaiting post-production.</p>
                        ) : (
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/60 shadow-sm">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                        <tr>
                                            <th className="px-3 py-2">Project</th>
                                            <th className="px-3 py-2 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                                        {pendingEditing.map((proj) => (
                                            <tr key={proj.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                <td className="px-3 py-2">
                                                    <Link
                                                        href={`/projects/${proj.id}`}
                                                        className="font-semibold text-slate-900 dark:text-white hover:underline block truncate max-w-[150px]"
                                                    >
                                                        {proj.name}
                                                    </Link>
                                                    <span className="text-[10px] text-slate-400">{proj.client?.name}</span>
                                                </td>
                                                <td className="px-3 py-2 text-right whitespace-nowrap">
                                                    <Badge variant="purple" size="sm">
                                                        {proj.status.replace('_', ' ')}
                                                    </Badge>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Equipment Register Quick Stats */}
                    <div className="glass-panel p-6 rounded-2xl border border-slate-800">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Camera className="w-5 h-5 text-sky-400" />
                                <h3 className="text-base font-semibold text-white">Gear Availability</h3>
                            </div>
                            <Link href="/assets" className="text-xs text-sky-400 hover:underline">
                                Inventory →
                            </Link>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800">
                                <span className="text-xs text-slate-400 block">Available</span>
                                <span className="text-lg font-bold text-emerald-400">{assetStats?.available || 0}</span>
                            </div>
                            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800">
                                <span className="text-xs text-slate-400 block">Reserved</span>
                                <span className="text-lg font-bold text-indigo-400">{assetStats?.reserved || 0}</span>
                            </div>
                            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800">
                                <span className="text-xs text-slate-400 block">Repair</span>
                                <span className="text-lg font-bold text-rose-400">{assetStats?.maintenance || 0}</span>
                            </div>
                        </div>
                    </div>

                    {/* Overdue Invoices Quick Alert */}
                    {isFinancialRole && overdueInvoicesList?.length > 0 && (
                        <div className="glass-panel p-6 rounded-2xl border border-rose-500/20 bg-rose-500/5 space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                                    <h4 className="text-sm font-semibold text-white">Overdue Balances</h4>
                                </div>
                                <Link href="/finance" className="text-xs text-rose-400 hover:underline">
                                    Invoices →
                                </Link>
                            </div>

                            <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-900/70">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                        <tr>
                                            <th className="px-3 py-2">Invoice #</th>
                                            <th className="px-3 py-2">Client</th>
                                            <th className="px-3 py-2 text-right">Overdue</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                                        {overdueInvoicesList.slice(0, 4).map((inv) => (
                                            <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                <td className="px-3 py-2 font-mono font-bold text-rose-400">
                                                    {inv.invoiceNumber}
                                                </td>
                                                <td className="px-3 py-2 truncate max-w-[100px] text-slate-300">
                                                    {inv.project?.client?.name}
                                                </td>
                                                <td className="px-3 py-2 text-right font-bold text-rose-400 whitespace-nowrap">
                                                    ₹{Number(inv.outstandingAmount || inv.totalAmount).toLocaleString('en-IN')}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
