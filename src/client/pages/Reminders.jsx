'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import {
    BellRing,
    Plus,
    Play,
    CheckCircle2,
    Clock,
    Send,
    ChevronDown,
    ChevronRight,
    Search,
    RotateCcw,
    Mail,
    FileText,
    ShieldAlert,
    Check,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { validateEmail } from '../utils/validation';
import { Modal } from '../components/common/Modal';
import { format } from 'date-fns';
import { safeFormatDate } from '../utils/date';

export const Reminders = () => {
    const [rules, setRules] = useState([]);
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('rules');

    // Rule Filters
    const [ruleSearch, setRuleSearch] = useState('');
    const [triggerTypeFilter, setTriggerTypeFilter] = useState('all');
    const [ruleStatusFilter, setRuleStatusFilter] = useState('all');
    const [expandedRules, setExpandedRules] = useState(new Set());

    // Log Filters
    const [logSearch, setLogSearch] = useState('');
    const [logStatusFilter, setLogStatusFilter] = useState('all');
    const [expandedLogs, setExpandedLogs] = useState(new Set());

    // Trigger status
    const [triggering, setTriggering] = useState(false);
    const [triggerResult, setTriggerResult] = useState(null);

    // Test Reminder Modal
    const [isTestModalOpen, setIsTestModalOpen] = useState(false);
    const [testInvoiceId, setTestInvoiceId] = useState('');
    const [testEmail, setTestEmail] = useState('');
    const [testEmailError, setTestEmailError] = useState(null);
    const [invoices, setInvoices] = useState([]);
    const [testResult, setTestResult] = useState(null);

    // Create Rule Modal
    const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
    const [ruleForm, setRuleForm] = useState({
        name: '',
        triggerType: 'before_due',
        offsetDays: 3,
        templateSubject: 'Upcoming Payment Reminder: Invoice #{invoiceNumber} for {projectName}',
        templateBody:
            'Dear {clientName},\n\nThis is a friendly reminder from {studioName} that your upcoming invoice #{invoiceNumber} for {projectName} is due on {dueDate}.\n\nOutstanding Balance: {outstandingBalance}\n\nWarm regards,\n{studioName}',
        enabled: true,
    });

    const fetchData = async () => {
        try {
            setLoading(true);
            const [rulesRes, logsRes, invRes] = await Promise.all([
                api.get('/reminders/rules'),
                api.get('/reminders/logs?limit=50'),
                api.get('/finance/invoices?status=all'),
            ]);
            setRules(rulesRes || []);
            setLogs(logsRes || []);
            setInvoices(invRes.data || []);
            if (invRes.data?.length > 0) {
                setTestInvoiceId(invRes.data[0].id);
            }
        } catch (err) {
            console.error('Failed to load reminders data:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // Filtered Rules
    const filteredRules = useMemo(() => {
        let list = [...rules];

        if (triggerTypeFilter !== 'all') {
            list = list.filter((r) => r.triggerType === triggerTypeFilter);
        }

        if (ruleStatusFilter === 'enabled') {
            list = list.filter((r) => r.enabled);
        } else if (ruleStatusFilter === 'disabled') {
            list = list.filter((r) => !r.enabled);
        }

        if (ruleSearch) {
            const q = ruleSearch.toLowerCase();
            list = list.filter(
                (r) =>
                    r.name?.toLowerCase().includes(q) ||
                    r.templateSubject?.toLowerCase().includes(q) ||
                    r.templateBody?.toLowerCase().includes(q)
            );
        }

        return list;
    }, [rules, triggerTypeFilter, ruleStatusFilter, ruleSearch]);

    // Filtered Logs
    const filteredLogs = useMemo(() => {
        let list = [...logs];

        if (logStatusFilter !== 'all') {
            list = list.filter((l) => l.status === logStatusFilter);
        }

        if (logSearch) {
            const q = logSearch.toLowerCase();
            list = list.filter(
                (l) =>
                    l.destination?.toLowerCase().includes(q) ||
                    l.invoice?.invoiceNumber?.toLowerCase().includes(q) ||
                    l.reminderRule?.name?.toLowerCase().includes(q) ||
                    l.idempotencyKey?.toLowerCase().includes(q)
            );
        }

        return list;
    }, [logs, logStatusFilter, logSearch]);

    const toggleRuleRow = (id) => {
        setExpandedRules((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleLogRow = (id) => {
        setExpandedLogs((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleRunNow = async () => {
        try {
            setTriggering(true);
            const res = await api.post('/reminders/run-now');
            setTriggerResult(
                `Cycle executed: ${res.result.sentReminders} sent, ${res.result.skippedReminders} skipped (idempotent / zero balance).`
            );
            fetchData();
        } catch (err) {
            alert(err.message || 'Failed to trigger reminder worker');
        } finally {
            setTriggering(false);
        }
    };

    const handleSendTestReminder = async (e) => {
        e.preventDefault();
        setTestEmailError(null);
        if (testEmail) {
            const err = validateEmail(testEmail, { fieldName: 'Destination email' });
            if (err) {
                setTestEmailError(err);
                return;
            }
        }
        try {
            const res = await api.post('/reminders/test', {
                invoiceId: testInvoiceId,
                testEmail: testEmail || undefined,
            });
            setTestResult(res);
            fetchData();
        } catch (err) {
            alert(err.message || 'Failed to send test reminder');
        }
    };

    const handleToggleRule = async (ruleId, enabled) => {
        try {
            await api.put(`/reminders/rules/${ruleId}`, { enabled: !enabled });
            fetchData();
        } catch (err) {
            alert(err.message || 'Failed to update rule');
        }
    };

    const handleCreateRule = async (e) => {
        e.preventDefault();
        try {
            await api.post('/reminders/rules', ruleForm);
            setIsRuleModalOpen(false);
            fetchData();
        } catch (err) {
            alert(err.message || 'Failed to create reminder rule');
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Automated Payment Reminders</h1>
                    <p className="text-sm text-slate-400">
                        Server-side cron worker with rule customization, template variables, and duplicate prevention.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setIsTestModalOpen(true)}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                    >
                        <Send className="w-3.5 h-3.5 text-indigo-400" />
                        Send Test Preview
                    </button>

                    <button
                        onClick={handleRunNow}
                        disabled={triggering}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50 cursor-pointer"
                    >
                        <Play className="w-3.5 h-3.5" />
                        {triggering ? 'Executing Worker...' : 'Run Engine Now'}
                    </button>
                </div>
            </div>

            {triggerResult && (
                <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{triggerResult}</span>
                </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
                <button
                    onClick={() => setActiveTab('rules')}
                    className={`pb-3 px-4 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 flex items-center gap-2 cursor-pointer ${
                        activeTab === 'rules'
                            ? 'border-indigo-500 text-indigo-400'
                            : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                >
                    <BellRing className="w-4 h-4" />
                    Configured Rules ({rules.length})
                </button>
                <button
                    onClick={() => setActiveTab('logs')}
                    className={`pb-3 px-4 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 flex items-center gap-2 cursor-pointer ${
                        activeTab === 'logs'
                            ? 'border-indigo-500 text-indigo-400'
                            : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                >
                    <Clock className="w-4 h-4" />
                    Delivery History & Idempotency Logs ({logs.length})
                </button>
            </div>

            {/* TAB 1: RULES TABLE */}
            {activeTab === 'rules' && (
                <div className="space-y-4">
                    {/* Filter Toolbar */}
                    <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {/* Search */}
                            <div className="relative lg:col-span-2">
                                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                                <input
                                    type="text"
                                    placeholder="Search rules by name or subject line..."
                                    value={ruleSearch}
                                    onChange={(e) => setRuleSearch(e.target.value)}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                                />
                            </div>

                            {/* Trigger Type Filter */}
                            <select
                                value={triggerTypeFilter}
                                onChange={(e) => setTriggerTypeFilter(e.target.value)}
                                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                            >
                                <option value="all">All Trigger Timings</option>
                                <option value="before_due">Before Due Date</option>
                                <option value="on_due">On Due Date</option>
                                <option value="after_due">After Due Date (Overdue)</option>
                            </select>

                            {/* Rule Status Filter */}
                            <select
                                value={ruleStatusFilter}
                                onChange={(e) => setRuleStatusFilter(e.target.value)}
                                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                            >
                                <option value="all">All Rule Statuses</option>
                                <option value="enabled">Enabled Only</option>
                                <option value="disabled">Disabled Only</option>
                            </select>
                        </div>

                        {/* Sub-toolbar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                            <div className="flex items-center gap-2 text-slate-400">
                                <span>
                                    Showing <strong className="text-white">{filteredRules.length}</strong> active rule{filteredRules.length === 1 ? '' : 's'}
                                </span>
                                {(ruleSearch || triggerTypeFilter !== 'all' || ruleStatusFilter !== 'all') && (
                                    <button
                                        onClick={() => {
                                            setRuleSearch('');
                                            setTriggerTypeFilter('all');
                                            setRuleStatusFilter('all');
                                        }}
                                        className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-semibold ml-2 cursor-pointer"
                                    >
                                        <RotateCcw className="w-3 h-3" /> Reset
                                    </button>
                                )}
                            </div>

                            <button
                                onClick={() => setIsRuleModalOpen(true)}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/25 flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" /> Add Reminder Rule
                            </button>
                        </div>
                    </div>

                    {/* Rules Data Table */}
                    {loading ? (
                        <div className="flex items-center justify-center min-h-[30vh]">
                            <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                        </div>
                    ) : filteredRules.length === 0 ? (
                        <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800 space-y-3">
                            <BellRing className="w-10 h-10 text-slate-600 mx-auto" />
                            <p className="text-sm text-slate-400">No reminder rules found matching criteria.</p>
                        </div>
                    ) : (
                        <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-100/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase text-[10px] tracking-wider select-none">
                                        <tr>
                                            <th className="w-10 px-3 py-3.5 text-center"></th>
                                            <th className="px-4 py-3.5">Rule Name</th>
                                            <th className="px-4 py-3.5">Trigger Condition</th>
                                            <th className="px-4 py-3.5">Email Subject Line</th>
                                            <th className="px-4 py-3.5 text-center">Max Tries</th>
                                            <th className="px-4 py-3.5 text-center">Status</th>
                                            <th className="px-4 py-3.5 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                                        {filteredRules.map((rule) => {
                                            const isExpanded = expandedRules.has(rule.id);

                                            return (
                                                <React.Fragment key={rule.id}>
                                                    <tr
                                                        onClick={() => toggleRuleRow(rule.id)}
                                                        className={`transition-colors cursor-pointer group ${
                                                            isExpanded ? 'bg-indigo-50/80 dark:bg-indigo-950/20' : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                                                        }`}
                                                    >
                                                        {/* Chevron */}
                                                        <td className="px-3 py-4 text-center">
                                                            <button
                                                                type="button"
                                                                aria-label="Expand rule details"
                                                                className="p-1 rounded-md text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                            >
                                                                {isExpanded ? (
                                                                    <ChevronDown className="w-4 h-4 text-indigo-400" />
                                                                ) : (
                                                                    <ChevronRight className="w-4 h-4" />
                                                                )}
                                                            </button>
                                                        </td>

                                                        {/* Rule Name */}
                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <span className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                                                                {rule.name}
                                                            </span>
                                                        </td>

                                                        {/* Trigger Condition */}
                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <span className="font-semibold text-indigo-400 text-xs">
                                                                {rule.triggerType === 'before_due'
                                                                    ? `${rule.offsetDays} Days Before Due`
                                                                    : rule.triggerType === 'after_due'
                                                                    ? `${rule.offsetDays} Days After Due`
                                                                    : 'On Due Date'}
                                                            </span>
                                                        </td>

                                                        {/* Subject Line */}
                                                        <td className="px-4 py-4 max-w-xs truncate text-slate-300">
                                                            {rule.templateSubject}
                                                        </td>

                                                        {/* Max Attempts */}
                                                        <td className="px-4 py-4 text-center whitespace-nowrap font-mono text-slate-400">
                                                            {rule.maxAttempts}
                                                        </td>

                                                        {/* Status Badge */}
                                                        <td className="px-4 py-4 text-center whitespace-nowrap">
                                                            <Badge variant={rule.enabled ? 'success' : 'neutral'} size="sm" dot>
                                                                {rule.enabled ? 'Enabled' : 'Disabled'}
                                                            </Badge>
                                                        </td>

                                                        {/* Actions */}
                                                        <td className="px-4 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleRule(rule.id, rule.enabled)}
                                                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                                                    rule.enabled
                                                                        ? 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'
                                                                        : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                                                                }`}
                                                            >
                                                                {rule.enabled ? 'Disable' : 'Enable'}
                                                            </button>
                                                        </td>
                                                    </tr>

                                                    {/* Collapsible Row Details Drawer */}
                                                    {isExpanded && (
                                                        <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                            <td colSpan={7} className="px-6 py-5">
                                                                <div className="space-y-4">
                                                                    <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs">
                                                                        <span className="font-semibold text-indigo-400 flex items-center gap-1.5">
                                                                            <Mail className="w-3.5 h-3.5" />
                                                                            Automated Email Template Preview
                                                                        </span>
                                                                        <span className="text-slate-500 font-mono text-[11px]">
                                                                            Channel: {rule.channel.toUpperCase()} • Max Attempts: {rule.maxAttempts}
                                                                        </span>
                                                                    </div>

                                                                    <div className="p-4 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm">
                                                                        <div className="text-xs font-semibold text-indigo-300">
                                                                            Subject:{' '}
                                                                            <span className="text-white font-normal">
                                                                                {rule.templateSubject}
                                                                            </span>
                                                                        </div>
                                                                        <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-300 whitespace-pre-line font-sans leading-relaxed">
                                                                            {rule.templateBody}
                                                                        </div>
                                                                    </div>

                                                                    <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-3">
                                                                        <span className="text-slate-300 font-semibold">
                                                                            Supported Template Tags:
                                                                        </span>
                                                                        <code className="text-indigo-400 bg-slate-950 px-1.5 py-0.5 rounded">
                                                                            {'{clientName}'}
                                                                        </code>
                                                                        <code className="text-indigo-400 bg-slate-950 px-1.5 py-0.5 rounded">
                                                                            {'{projectName}'}
                                                                        </code>
                                                                        <code className="text-indigo-400 bg-slate-950 px-1.5 py-0.5 rounded">
                                                                            {'{invoiceNumber}'}
                                                                        </code>
                                                                        <code className="text-indigo-400 bg-slate-950 px-1.5 py-0.5 rounded">
                                                                            {'{dueDate}'}
                                                                        </code>
                                                                        <code className="text-indigo-400 bg-slate-950 px-1.5 py-0.5 rounded">
                                                                            {'{outstandingBalance}'}
                                                                        </code>
                                                                        <code className="text-indigo-400 bg-slate-950 px-1.5 py-0.5 rounded">
                                                                            {'{studioName}'}
                                                                        </code>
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
            )}

            {/* TAB 2: LOGS TABLE */}
            {activeTab === 'logs' && (
                <div className="space-y-4">
                    {/* Log Filters Toolbar */}
                    <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div className="relative lg:col-span-2">
                                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                                <input
                                    type="text"
                                    placeholder="Search logs by invoice #, destination email, or rule..."
                                    value={logSearch}
                                    onChange={(e) => setLogSearch(e.target.value)}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                                />
                            </div>

                            <select
                                value={logStatusFilter}
                                onChange={(e) => setLogStatusFilter(e.target.value)}
                                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                            >
                                <option value="all">All Delivery Statuses</option>
                                <option value="sent">Dispatched / Sent</option>
                                <option value="failed">Failed Delivery</option>
                                <option value="skipped">Skipped (Zero Balance / Duplicate)</option>
                            </select>
                        </div>
                    </div>

                    {/* Logs Table with Collapsible Rows */}
                    <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase text-[10px] tracking-wider select-none">
                                    <tr>
                                        <th className="w-10 px-3 py-3.5 text-center"></th>
                                        <th className="px-4 py-3.5">Invoice #</th>
                                        <th className="px-4 py-3.5">Destination</th>
                                        <th className="px-4 py-3.5">Rule / Event</th>
                                        <th className="px-4 py-3.5">Scheduled Date</th>
                                        <th className="px-4 py-3.5">Sent Timestamp</th>
                                        <th className="px-4 py-3.5">Idempotency Key</th>
                                        <th className="px-4 py-3.5 text-right">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                                    {filteredLogs.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-5 py-8 text-center text-slate-500">
                                                No reminder dispatches recorded matching criteria.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredLogs.map((log) => {
                                            const isExpanded = expandedLogs.has(log.id);

                                            return (
                                                <React.Fragment key={log.id}>
                                                    <tr
                                                        onClick={() => toggleLogRow(log.id)}
                                                        className={`transition-colors cursor-pointer group ${
                                                            isExpanded ? 'bg-indigo-50/80 dark:bg-indigo-950/20' : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                                                        }`}
                                                    >
                                                        {/* Chevron */}
                                                        <td className="px-3 py-4 text-center">
                                                            <button
                                                                type="button"
                                                                aria-label="Expand log details"
                                                                className="p-1 rounded-md text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                            >
                                                                {isExpanded ? (
                                                                    <ChevronDown className="w-4 h-4 text-indigo-400" />
                                                                ) : (
                                                                    <ChevronRight className="w-4 h-4" />
                                                                )}
                                                            </button>
                                                        </td>

                                                        <td className="px-4 py-4 font-mono font-bold text-indigo-400">
                                                            {log.invoice?.invoiceNumber || '—'}
                                                        </td>

                                                        <td className="px-4 py-4 text-slate-900 dark:text-white font-medium">{log.destination}</td>

                                                        <td className="px-4 py-4 text-slate-300">
                                                            {log.reminderRule?.name || 'Manual Test'}
                                                        </td>

                                                        <td className="px-4 py-4 text-slate-400 whitespace-nowrap">
                                                            {safeFormatDate(log.scheduledAt, 'dd MMM yyyy')}
                                                        </td>

                                                        <td className="px-4 py-4 text-slate-400 whitespace-nowrap">
                                                            {log.sentAt ? safeFormatDate(log.sentAt, 'dd MMM HH:mm:ss') : 'Pending'}
                                                        </td>

                                                        <td
                                                            className="px-4 py-4 font-mono text-[10px] text-slate-500 max-w-xs truncate"
                                                            title={log.idempotencyKey}
                                                        >
                                                            {log.idempotencyKey}
                                                        </td>

                                                        <td className="px-4 py-4 text-right">
                                                            <Badge
                                                                variant={
                                                                    log.status === 'sent'
                                                                        ? 'success'
                                                                        : log.status === 'failed'
                                                                        ? 'danger'
                                                                        : 'warning'
                                                                }
                                                                size="sm"
                                                            >
                                                                {log.status}
                                                            </Badge>
                                                        </td>
                                                    </tr>

                                                    {/* Collapsible Row Details Drawer */}
                                                    {isExpanded && (
                                                        <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                            <td colSpan={8} className="px-6 py-4">
                                                                <div className="space-y-2 text-xs">
                                                                    <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                                                                        <span className="font-semibold text-white">
                                                                            Execution Audit & Safeguards
                                                                        </span>
                                                                        <span className="text-slate-400">
                                                                            Retry Count: <strong className="text-white">{log.retryCount || 0}</strong>
                                                                        </span>
                                                                    </div>
                                                                    <p className="text-slate-300">
                                                                        Idempotency Hash:{' '}
                                                                        <code className="font-mono text-indigo-400 bg-slate-900 px-2 py-0.5 rounded">
                                                                            {log.idempotencyKey}
                                                                        </code>
                                                                    </p>
                                                                    {log.errorMessage && (
                                                                        <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300">
                                                                            Error Log: {log.errorMessage}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Test Reminder Modal */}
            <Modal
                isOpen={isTestModalOpen}
                onClose={() => setIsTestModalOpen(false)}
                title="Send Live Test Reminder"
                subtitle="Evaluate rendering variables and simulate email delivery to console / inbox."
            >
                <form onSubmit={handleSendTestReminder} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Select Target Invoice *</label>
                        <select
                            required
                            value={testInvoiceId}
                            onChange={(e) => setTestInvoiceId(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        >
                            {invoices.map((inv) => (
                                <option key={inv.id} value={inv.id}>
                                    {inv.invoiceNumber} — {inv.project?.client?.name} (₹{inv.totalAmount})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                            Destination Email Override (Optional)
                        </label>
                        <input
                            type="email"
                            placeholder="Defaults to client email if blank"
                            value={testEmail}
                            onChange={(e) => {
                                setTestEmail(e.target.value);
                                if (testEmailError) setTestEmailError(null);
                            }}
                            className={`w-full bg-slate-950 border ${
                                testEmailError ? 'border-rose-500' : 'border-slate-800'
                            } rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500`}
                        />
                        {testEmailError && (
                            <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{testEmailError}</p>
                        )}
                    </div>

                    {testResult && (
                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs space-y-1">
                            <p className="font-semibold">Simulated Email Dispatched Successfully!</p>
                            <p className="text-[11px] text-slate-400">Message ID: {testResult.messageId}</p>
                            <p className="text-[11px] text-slate-400">To: {testResult.recipient}</p>
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsTestModalOpen(false)}
                            className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                        >
                            Close
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                        >
                            Dispatch Test
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Create Rule Modal */}
            <Modal
                isOpen={isRuleModalOpen}
                onClose={() => setIsRuleModalOpen(false)}
                title="Create Automated Reminder Rule"
                subtitle="Configure schedule triggers and customized email templates."
            >
                <form onSubmit={handleCreateRule} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Rule Name *</label>
                        <input
                            required
                            placeholder="e.g. 3 Days Before Due Date Notice"
                            value={ruleForm.name}
                            onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Trigger Condition *</label>
                            <select
                                value={ruleForm.triggerType}
                                onChange={(e) => setRuleForm({ ...ruleForm, triggerType: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            >
                                <option value="before_due">Before Due Date</option>
                                <option value="on_due">On Due Date</option>
                                <option value="after_due">After Due Date (Overdue)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Offset (Days) *</label>
                            <input
                                type="number"
                                min={0}
                                required
                                value={ruleForm.offsetDays}
                                onChange={(e) => setRuleForm({ ...ruleForm, offsetDays: parseInt(e.target.value, 10) || 0 })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Email Subject Template *</label>
                        <input
                            required
                            value={ruleForm.templateSubject}
                            onChange={(e) => setRuleForm({ ...ruleForm, templateSubject: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Email Body Template *</label>
                        <textarea
                            required
                            rows={4}
                            value={ruleForm.templateBody}
                            onChange={(e) => setRuleForm({ ...ruleForm, templateBody: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsRuleModalOpen(false)}
                            className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                        >
                            Save Rule
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};
