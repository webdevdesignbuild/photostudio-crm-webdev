'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
    Receipt,
    Plus,
    Search,
    Printer,
    RotateCcw,
    ChevronDown,
    ChevronRight,
    CreditCard,
    DollarSign,
    Calendar,
    ExternalLink,
    AlertTriangle,
    CheckCircle2,
    Clock,
    Download,
    Building,
    FileText,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { safeFormatDate, safeGetTime } from '../utils/date';
import Link from 'next/link';
import { ExportModal } from '../components/common/ExportModal';

export const Invoices = () => {
    const { activeStudio, activeRole } = useAuth();
    const [invoices, setInvoices] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [sortBy, setSortBy] = useState('due_date_desc');

    // Collapsible Rows State
    const [expandedRows, setExpandedRows] = useState(new Set());
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);

    // Create Invoice Modal
    const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
    const [invoiceForm, setInvoiceForm] = useState({
        projectId: '',
        invoiceNumber: '',
        gstNumber: '',
        dueDate: safeFormatDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd'),
        discountAmount: 0,
        taxAmount: 0,
        notes: 'Payment terms: Balance due before wedding day.',
        items: [{ description: 'Full Day Cinematic Wedding Coverage', quantity: 1, unitPrice: 125000 }],
    });

    const handleOpenCreateInvoice = () => {
        const studioGst = activeStudio?.gstNumber || activeStudio?.customSettings?.gstNumber || '';
        setInvoiceForm({
            projectId: projects[0]?.id || '',
            invoiceNumber: '',
            gstNumber: studioGst,
            dueDate: safeFormatDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd'),
            discountAmount: 0,
            taxAmount: 0,
            notes: 'Payment terms: Balance due before wedding day.',
            items: [{ description: 'Full Day Cinematic Wedding Coverage', quantity: 1, unitPrice: 125000 }],
        });
        setIsInvoiceModalOpen(true);
    };

    // Record Payment Modal
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [paymentForm, setPaymentForm] = useState({
        amount: 50000,
        paymentMethod: 'bank_transfer',
        transactionReference: '',
        notes: '',
    });

    // Print Invoice Modal
    const [printInvoice, setPrintInvoice] = useState(null);

    // Reverse Payment Modal
    const [reversePaymentId, setReversePaymentId] = useState(null);
    const [reversalReason, setReversalReason] = useState('');

    const fetchInvoices = async () => {
        try {
            setLoading(true);
            const res = await api.get(
                `/finance/invoices?search=${encodeURIComponent(search)}&status=${statusFilter}`
            );
            setInvoices(res.data || []);
        } catch (err) {
            console.error('Failed to load invoices:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchProjects = async () => {
        try {
            const res = await api.get('/projects?limit=50');
            setProjects(res.data || []);
            if (res.data?.length > 0 && !invoiceForm.projectId) {
                setInvoiceForm((prev) => ({ ...prev, projectId: res.data[0].id }));
            }
        } catch (err) {
            console.error('Failed to load projects for invoice creation:', err);
        }
    };

    useEffect(() => {
        fetchProjects();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchInvoices();
        }, 300);
        return () => clearTimeout(timer);
    }, [search, statusFilter]);

    // Client-side sorting
    const filteredInvoices = useMemo(() => {
        let list = [...invoices];

        list.sort((a, b) => {
            if (sortBy === 'due_date_desc') return safeGetTime(b.dueDate) - safeGetTime(a.dueDate);
            if (sortBy === 'due_date_asc') return safeGetTime(a.dueDate) - safeGetTime(b.dueDate);
            if (sortBy === 'amount_high') return Number(b.totalAmount) - Number(a.totalAmount);
            if (sortBy === 'amount_low') return Number(a.totalAmount) - Number(b.totalAmount);
            if (sortBy === 'outstanding_high') return (b.outstandingAmount || 0) - (a.outstandingAmount || 0);
            return 0;
        });

        return list;
    }, [invoices, sortBy]);

    // Expand / Collapse Handlers
    const toggleRow = (id) => {
        setExpandedRows((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const expandAll = () => {
        setExpandedRows(new Set(filteredInvoices.map((inv) => inv.id)));
    };

    const collapseAll = () => {
        setExpandedRows(new Set());
    };

    const resetFilters = () => {
        setSearch('');
        setStatusFilter('all');
        setSortBy('due_date_desc');
    };

    const handleCreateInvoice = async (e) => {
        e.preventDefault();
        try {
            await api.post('/finance/invoices', invoiceForm);
            setIsInvoiceModalOpen(false);
            fetchInvoices();
        } catch (err) {
            alert(err.message || 'Failed to create invoice');
        }
    };

    const handleRecordPayment = async (e) => {
        e.preventDefault();
        if (!selectedInvoice) return;
        try {
            await api.post('/finance/payments', {
                projectId: selectedInvoice.projectId,
                invoiceId: selectedInvoice.id,
                ...paymentForm,
            });
            setIsPaymentModalOpen(false);
            setSelectedInvoice(null);
            fetchInvoices();
        } catch (err) {
            alert(err.message || 'Failed to record payment');
        }
    };

    const handleReversePayment = async (e) => {
        e.preventDefault();
        if (!reversePaymentId) return;
        try {
            await api.post('/finance/payments/reverse', {
                paymentId: reversePaymentId,
                reason: reversalReason,
            });
            setReversePaymentId(null);
            setReversalReason('');
            fetchInvoices();
        } catch (err) {
            alert(err.message || 'Payment reversal failed');
        }
    };

    const openPrintModal = async (invId) => {
        try {
            const res = await api.get(`/finance/invoices/${invId}`);
            setPrintInvoice(res);
        } catch (err) {
            alert(err.message || 'Failed to load invoice details');
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Invoices & Financial Ledger</h1>
                    <p className="text-sm text-slate-400">
                        Immutable payment receipts, advance installments, outstanding reconciliations and audit reversals.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => setIsExportModalOpen(true)}
                        className="px-3.5 py-2.5 rounded-xl font-semibold text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 flex items-center gap-2 transition-all cursor-pointer shadow-sm"
                    >
                        <Download className="w-4 h-4 text-indigo-400" />
                        <span>Export Ledger (CSV)</span>
                    </button>
                    <button
                        onClick={handleOpenCreateInvoice}
                        className="px-4 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        Create New Invoice
                    </button>
                </div>
            </div>

            {/* Filter Toolbar */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* Search */}
                    <div className="relative lg:col-span-2">
                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                        <input
                            type="text"
                            placeholder="Search by invoice #, project title, or client..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                        />
                    </div>

                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="all">All Invoices</option>
                        <option value="sent">Sent / Pending</option>
                        <option value="partially_paid">Partially Paid</option>
                        <option value="paid">Fully Paid</option>
                        <option value="overdue">Overdue</option>
                    </select>

                    {/* Sort By */}
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                        <option value="due_date_desc">Due Date (Newest First)</option>
                        <option value="due_date_asc">Due Date (Urgent First)</option>
                        <option value="amount_high">Total Amount (High → Low)</option>
                        <option value="amount_low">Total Amount (Low → High)</option>
                        <option value="outstanding_high">Outstanding Balance (High → Low)</option>
                    </select>
                </div>

                {/* Sub-toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="flex items-center gap-2 text-slate-400">
                        <span>
                            Showing <strong className="text-white">{filteredInvoices.length}</strong> invoice{filteredInvoices.length === 1 ? '' : 's'}
                        </span>
                        {(search || statusFilter !== 'all' || sortBy !== 'due_date_desc') && (
                            <button
                                onClick={resetFilters}
                                className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-semibold ml-2 cursor-pointer"
                            >
                                <RotateCcw className="w-3 h-3" /> Reset Filters
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={expandAll}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        >
                            Expand All
                        </button>
                        <button
                            type="button"
                            onClick={collapseAll}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        >
                            Collapse All
                        </button>
                    </div>
                </div>
            </div>

            {/* Invoices Data Table with Collapsible Rows */}
            {loading ? (
                <div className="flex items-center justify-center min-h-[30vh]">
                    <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                </div>
            ) : filteredInvoices.length === 0 ? (
                <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800 space-y-3">
                    <Receipt className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm text-slate-400">No invoices found matching criteria.</p>
                    <button
                        onClick={resetFilters}
                        className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                        Clear Filters
                    </button>
                </div>
            ) : (
                <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-100/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase text-[10px] tracking-wider select-none">
                                <tr>
                                    <th className="w-10 px-3 py-3.5 text-center"></th>
                                    <th className="px-4 py-3.5">Invoice #</th>
                                    <th className="px-4 py-3.5">Project & Client</th>
                                    <th className="px-4 py-3.5">Due Date</th>
                                    <th className="px-4 py-3.5">Total Amount</th>
                                    <th className="px-4 py-3.5">Paid to Date</th>
                                    <th className="px-4 py-3.5">Outstanding Due</th>
                                    <th className="px-4 py-3.5">Status</th>
                                    <th className="px-4 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                                {filteredInvoices.map((inv) => {
                                    const isExpanded = expandedRows.has(inv.id);
                                    const items = inv.invoiceItems || [];
                                    const payments = inv.clientPayments || [];

                                    return (
                                        <React.Fragment key={inv.id}>
                                            <tr
                                                onClick={() => toggleRow(inv.id)}
                                                className={`transition-colors cursor-pointer group ${
                                                    isExpanded ? 'bg-indigo-50/80 dark:bg-indigo-950/20' : 'hover:bg-slate-100/80 dark:hover:bg-slate-900/60'
                                                }`}
                                            >
                                                {/* Chevron */}
                                                <td className="px-3 py-4 text-center">
                                                    <button
                                                        type="button"
                                                        aria-label="Expand invoice line items and ledger"
                                                        className="p-1 rounded-md text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronDown className="w-4 h-4 text-indigo-400" />
                                                        ) : (
                                                            <ChevronRight className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                </td>

                                                {/* Invoice # */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-500/20">
                                                        {inv.invoiceNumber}
                                                    </span>
                                                </td>

                                                {/* Project & Client */}
                                                <td className="px-4 py-4">
                                                    <Link
                                                        href={`/projects/${inv.projectId}`}
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="font-bold text-slate-900 dark:text-white text-sm hover:underline block truncate max-w-xs group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors"
                                                    >
                                                        {inv.project?.name}
                                                    </Link>
                                                    <span className="text-[11px] text-slate-400">
                                                        {inv.project?.client?.name}
                                                    </span>
                                                </td>

                                                {/* Due Date */}
                                                <td className="px-4 py-4 whitespace-nowrap text-slate-300">
                                                    {safeFormatDate(inv.dueDate, 'dd MMM yyyy')}
                                                </td>

                                                {/* Total Amount */}
                                                <td className="px-4 py-4 whitespace-nowrap font-bold text-slate-900 dark:text-white">
                                                    ₹{Number(inv.totalAmount).toLocaleString('en-IN')}
                                                </td>

                                                {/* Paid to Date */}
                                                <td className="px-4 py-4 whitespace-nowrap font-semibold text-emerald-400">
                                                    ₹{Number(inv.paidAmount).toLocaleString('en-IN')}
                                                </td>

                                                {/* Outstanding */}
                                                <td className="px-4 py-4 whitespace-nowrap font-bold">
                                                    <span
                                                        className={
                                                            inv.outstandingAmount > 0 ? 'text-indigo-400' : 'text-emerald-400'
                                                        }
                                                    >
                                                        ₹{Number(inv.outstandingAmount).toLocaleString('en-IN')}
                                                    </span>
                                                </td>

                                                {/* Status Badge */}
                                                <td className="px-4 py-4 whitespace-nowrap">
                                                    <Badge
                                                        variant={
                                                            inv.calculatedStatus === 'paid'
                                                                ? 'success'
                                                                : inv.calculatedStatus === 'overdue'
                                                                ? 'danger'
                                                                : 'warning'
                                                        }
                                                        size="sm"
                                                    >
                                                        {inv.calculatedStatus?.replace('_', ' ')}
                                                    </Badge>
                                                </td>

                                                {/* Actions */}
                                                <td className="px-4 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                    <div className="inline-flex items-center gap-1.5">
                                                        {inv.outstandingAmount > 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedInvoice(inv);
                                                                    setPaymentForm({
                                                                        amount: inv.outstandingAmount,
                                                                        paymentMethod: 'bank_transfer',
                                                                        transactionReference: '',
                                                                        notes: '',
                                                                    });
                                                                    setIsPaymentModalOpen(true);
                                                                }}
                                                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                                                            >
                                                                Pay
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => openPrintModal(inv.id)}
                                                            title="Print invoice or save as PDF"
                                                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-indigo-300 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                                                        >
                                                            <Printer className="w-3.5 h-3.5" />
                                                            <span>Print / PDF</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>

                                            {/* Collapsible Row Details Drawer */}
                                            {isExpanded && (
                                                <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                    <td colSpan={9} className="px-6 py-5">
                                                        <div className="space-y-4">
                                                            {/* Invoice Header Details */}
                                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800 text-xs">
                                                                <div className="flex flex-wrap items-center gap-4 text-slate-300">
                                                                    <span>
                                                                        Invoice: <strong className="text-white">{inv.invoiceNumber}</strong>
                                                                    </span>
                                                                    <span>
                                                                        Client: <strong className="text-white">{inv.project?.client?.name}</strong>
                                                                    </span>
                                                                    <span>
                                                                        Project: <strong className="text-indigo-400">{inv.project?.name}</strong>
                                                                    </span>
                                                                    <span>
                                                                        Studio GSTIN:{' '}
                                                                        <strong className="text-slate-200 font-mono">
                                                                            {inv.gstNumber || inv.studio?.gstNumber || activeStudio?.gstNumber || 'Not Registered'}
                                                                        </strong>
                                                                    </span>
                                                                </div>

                                                                <div className="flex items-center gap-2">
                                                                    {inv.outstandingAmount > 0 && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setSelectedInvoice(inv);
                                                                                setPaymentForm({
                                                                                    amount: inv.outstandingAmount,
                                                                                    paymentMethod: 'bank_transfer',
                                                                                    transactionReference: '',
                                                                                    notes: '',
                                                                                });
                                                                                setIsPaymentModalOpen(true);
                                                                            }}
                                                                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1 cursor-pointer"
                                                                        >
                                                                            <CreditCard className="w-3 h-3" />
                                                                            Record Payment
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openPrintModal(inv.id)}
                                                                        className="px-3 py-1.5 bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-indigo-300 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                                                                    >
                                                                        <Printer className="w-3.5 h-3.5" />
                                                                        Print Tax Invoice (PDF)
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            {/* Itemized Line Items Sub-Table */}
                                                            <div>
                                                                <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-400 mb-2 flex items-center gap-1.5">
                                                                    <Receipt className="w-3.5 h-3.5" />
                                                                    Itemized Billable Items ({items.length})
                                                                </h4>

                                                                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50 shadow-sm">
                                                                    <table className="w-full text-left text-xs">
                                                                        <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                                                            <tr>
                                                                                <th className="px-3.5 py-2">Item Description</th>
                                                                                <th className="px-3.5 py-2 text-center">Qty</th>
                                                                                <th className="px-3.5 py-2 text-right">Unit Price</th>
                                                                                <th className="px-3.5 py-2 text-right">Line Total</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                                                                            {items.map((it) => (
                                                                                <tr key={it.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                                    <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-white">
                                                                                        {it.description}
                                                                                    </td>
                                                                                    <td className="px-3.5 py-2.5 text-center text-slate-400 font-mono">
                                                                                        {it.quantity}
                                                                                    </td>
                                                                                    <td className="px-3.5 py-2.5 text-right font-mono">
                                                                                        ₹{Number(it.unitPrice).toLocaleString('en-IN')}
                                                                                    </td>
                                                                                    <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 dark:text-white font-mono">
                                                                                        ₹{Number(it.lineTotal).toLocaleString('en-IN')}
                                                                                    </td>
                                                                                </tr>
                                                                            ))}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            </div>

                                                            {/* Payment Receipts Ledger Breakdown */}
                                                            {payments.length > 0 && (
                                                                <div>
                                                                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-2 flex items-center gap-1.5">
                                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                                        Recorded Payment Receipts ({payments.length})
                                                                    </h4>

                                                                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/50 shadow-sm">
                                                                        <table className="w-full text-left text-xs">
                                                                            <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase text-[9px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                                                                                <tr>
                                                                                    <th className="px-3.5 py-2">Payment Date</th>
                                                                                    <th className="px-3.5 py-2">Method</th>
                                                                                    <th className="px-3.5 py-2">Transaction Ref</th>
                                                                                    <th className="px-3.5 py-2">Amount</th>
                                                                                    <th className="px-3.5 py-2 text-right">Status</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                                                                                {payments.map((p) => (
                                                                                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                                        <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-400">
                                                                                            {safeFormatDate(p.paymentDate, 'dd MMM yyyy')}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 uppercase text-slate-300 font-semibold text-[10px]">
                                                                                            {p.paymentMethod}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 font-mono text-indigo-400 text-[11px]">
                                                                                            {p.transactionReference || 'N/A'}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 font-bold text-emerald-400">
                                                                                            ₹{Number(p.amount).toLocaleString('en-IN')}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2.5 text-right">
                                                                                            <Badge variant="success" size="sm">
                                                                                                {p.status}
                                                                                            </Badge>
                                                                                        </td>
                                                                                    </tr>
                                                                                ))}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                </div>
                                                            )}

                                                            {/* Invoice Notes */}
                                                            {inv.notes && (
                                                                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 text-xs text-slate-300">
                                                                    <strong className="text-slate-200">Payment Instructions: </strong>
                                                                    {inv.notes}
                                                                </div>
                                                            )}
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

            {/* Create Invoice Modal */}
            <Modal
                isOpen={isInvoiceModalOpen}
                onClose={() => setIsInvoiceModalOpen(false)}
                title="Create Itemized Invoice"
                subtitle="Issue an invoice with customized line items, discounts, and due date."
                maxWidth="xl"
            >
                <form onSubmit={handleCreateInvoice} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Select Project *</label>
                            <select
                                required
                                value={invoiceForm.projectId}
                                onChange={(e) => setInvoiceForm({ ...invoiceForm, projectId: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            >
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} ({p.client?.name})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Invoice Due Date *</label>
                            <input
                                type="date"
                                required
                                value={invoiceForm.dueDate}
                                onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Custom Invoice # (Auto-generated if empty)
                            </label>
                            <input
                                placeholder="e.g. INV-2026-004"
                                value={invoiceForm.invoiceNumber}
                                onChange={(e) => setInvoiceForm({ ...invoiceForm, invoiceNumber: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="block text-xs font-semibold text-slate-300">Studio GSTIN / Tax ID</label>
                                <span className="text-[10px] text-indigo-400 font-medium">Applied to this invoice</span>
                            </div>
                            <input
                                placeholder="e.g. 29ABCDE1234F1Z5"
                                value={invoiceForm.gstNumber}
                                onChange={(e) => setInvoiceForm({ ...invoiceForm, gstNumber: e.target.value.toUpperCase() })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono uppercase focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Discount Amount (₹)</label>
                            <input
                                type="number"
                                min={0}
                                value={invoiceForm.discountAmount}
                                onChange={(e) =>
                                    setInvoiceForm({ ...invoiceForm, discountAmount: parseFloat(e.target.value) || 0 })
                                }
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Tax / GST Amount (₹)</label>
                            <input
                                type="number"
                                min={0}
                                value={invoiceForm.taxAmount}
                                onChange={(e) =>
                                    setInvoiceForm({ ...invoiceForm, taxAmount: parseFloat(e.target.value) || 0 })
                                }
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    {/* Line Items */}
                    <div className="pt-2 border-t border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                                Billable Line Items
                            </span>
                            <button
                                type="button"
                                onClick={() =>
                                    setInvoiceForm({
                                        ...invoiceForm,
                                        items: [
                                            ...invoiceForm.items,
                                            { description: 'Additional Photographer / Album', quantity: 1, unitPrice: 25000 },
                                        ],
                                    })
                                }
                                className="text-xs text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" /> Add Item
                            </button>
                        </div>

                        {invoiceForm.items.map((item, idx) => (
                            <div key={idx} className="grid grid-cols-12 gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                                <div className="col-span-6">
                                    <input
                                        required
                                        placeholder="Item description"
                                        value={item.description}
                                        onChange={(e) => {
                                            const updated = [...invoiceForm.items];
                                            updated[idx].description = e.target.value;
                                            setInvoiceForm({ ...invoiceForm, items: updated });
                                        }}
                                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                    />
                                </div>
                                <div className="col-span-2">
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        placeholder="Qty"
                                        value={item.quantity}
                                        onChange={(e) => {
                                            const updated = [...invoiceForm.items];
                                            updated[idx].quantity = parseInt(e.target.value, 10) || 1;
                                            setInvoiceForm({ ...invoiceForm, items: updated });
                                        }}
                                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                    />
                                </div>
                                <div className="col-span-4">
                                    <input
                                        type="number"
                                        min={0}
                                        required
                                        placeholder="Price (₹)"
                                        value={item.unitPrice}
                                        onChange={(e) => {
                                            const updated = [...invoiceForm.items];
                                            updated[idx].unitPrice = parseFloat(e.target.value) || 0;
                                            setInvoiceForm({ ...invoiceForm, items: updated });
                                        }}
                                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                    />
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsInvoiceModalOpen(false)}
                            className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                        >
                            Issue Invoice
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Record Payment Modal */}
            <Modal
                isOpen={isPaymentModalOpen}
                onClose={() => setIsPaymentModalOpen(false)}
                title="Record Client Payment"
                subtitle="Append a verified transaction receipt to the immutable ledger."
            >
                <form onSubmit={handleRecordPayment} className="space-y-4">
                    {selectedInvoice && (
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                            <div className="flex justify-between">
                                <span className="text-slate-400">Invoice Number:</span>
                                <span className="font-mono font-bold text-indigo-400">{selectedInvoice.invoiceNumber}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-400">Client:</span>
                                <span className="text-white font-medium">{selectedInvoice.project?.client?.name}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-400">Total Outstanding Balance:</span>
                                <span className="font-bold text-emerald-400">
                                    ₹{Number(selectedInvoice.outstandingAmount).toLocaleString('en-IN')}
                                </span>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Payment Amount (₹) *</label>
                            <input
                                type="number"
                                required
                                min={1}
                                value={paymentForm.amount}
                                onChange={(e) =>
                                    setPaymentForm({ ...paymentForm, amount: parseFloat(e.target.value) || 0 })
                                }
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Payment Channel *</label>
                            <select
                                value={paymentForm.paymentMethod}
                                onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            >
                                <option value="bank_transfer">Bank Transfer (NEFT/RTGS)</option>
                                <option value="upi">UPI / QR Code</option>
                                <option value="cash">Cash in Studio</option>
                                <option value="card">Credit / Debit Card</option>
                                <option value="cheque">Cheque</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                            Transaction / UTR Reference
                        </label>
                        <input
                            placeholder="e.g. UTR-9876543210 / Cash Receipt #12"
                            value={paymentForm.transactionReference}
                            onChange={(e) => setPaymentForm({ ...paymentForm, transactionReference: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Internal Notes</label>
                        <input
                            placeholder="e.g. Advance deposit before pre-wedding shoot"
                            value={paymentForm.notes}
                            onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsPaymentModalOpen(false)}
                            className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20"
                        >
                            Record Receipt
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Print Invoice Modal */}
            <Modal
                isOpen={!!printInvoice}
                onClose={() => setPrintInvoice(null)}
                title={`Tax Invoice: ${printInvoice?.invoiceNumber || ''}`}
                subtitle="Official formatted client bill and payment receipt history."
                maxWidth="2xl"
            >
                {printInvoice && (
                    <div className="space-y-6">
                        {/* Screen-Only Action Banner */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-900/90 rounded-2xl border border-slate-800 print:hidden">
                            <div className="flex items-center gap-2.5">
                                <span className="font-mono text-xs font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-md">
                                    {printInvoice.invoiceNumber}
                                </span>
                                <Badge
                                    variant={
                                        printInvoice.calculatedStatus === 'paid'
                                            ? 'success'
                                            : printInvoice.calculatedStatus === 'overdue'
                                            ? 'danger'
                                            : 'warning'
                                    }
                                    size="sm"
                                >
                                    {printInvoice.calculatedStatus?.toUpperCase()}
                                </Badge>
                                <span className="text-xs text-slate-400">
                                    {printInvoice.project?.client?.name}
                                </span>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPrintInvoice(null)}
                                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
                                >
                                    Close
                                </button>
                                <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Printer className="w-4 h-4" />
                                    <span>Print / Save as PDF</span>
                                </button>
                            </div>
                        </div>

                        {/* ========================================================
                            OFFICIAL PRINTABLE INVOICE SHEET (Pure White Paper)
                            ======================================================== */}
                        <div
                            id="printable-invoice"
                            className="bg-white text-slate-900 p-8 sm:p-10 rounded-2xl border border-slate-200/90 shadow-xl space-y-6 print:p-0 print:border-none print:shadow-none font-sans"
                        >
                            {/* Invoice Header */}
                            <div className="flex justify-between items-start gap-6 border-b border-slate-200 pb-6">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <h2 className="font-extrabold text-xl sm:text-2xl text-slate-950 tracking-tight">
                                            {printInvoice.studio?.name || activeStudio?.studioName || 'Photography Studio'}
                                        </h2>
                                    </div>
                                    <p className="text-xs text-slate-600 max-w-sm leading-relaxed">
                                        {[printInvoice.studio?.address, printInvoice.studio?.city || activeStudio?.city || 'India'].filter(Boolean).join(', ')}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-1">
                                        {printInvoice.studio?.phone && (
                                            <span>Tel: <strong>{printInvoice.studio.phone}</strong></span>
                                        )}
                                        {printInvoice.studio?.email && (
                                            <span>Email: <strong>{printInvoice.studio.email}</strong></span>
                                        )}
                                    </div>
                                    <div className="pt-1.5">
                                        <span className="inline-block px-2.5 py-1 bg-slate-100 border border-slate-300 rounded font-mono text-xs font-bold text-slate-800">
                                            Studio GSTIN: {printInvoice.gstNumber || printInvoice.studio?.gstNumber || activeStudio?.gstNumber || activeStudio?.customSettings?.gstNumber || 'Not Registered'}
                                        </span>
                                    </div>
                                </div>

                                <div className="text-right space-y-1 shrink-0">
                                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-wider">
                                        TAX INVOICE
                                    </h1>
                                    <p className="font-mono font-bold text-sm text-indigo-700">
                                        #{printInvoice.invoiceNumber}
                                    </p>
                                    <div className="text-xs text-slate-600 pt-1 space-y-0.5">
                                        <p>
                                            Issue Date:{' '}
                                            <strong className="text-slate-900 font-semibold">
                                                {safeFormatDate(printInvoice.issueDate, 'dd MMM yyyy')}
                                            </strong>
                                        </p>
                                        <p>
                                            Payment Due:{' '}
                                            <strong className="text-slate-900 font-semibold">
                                                {safeFormatDate(printInvoice.dueDate, 'dd MMM yyyy')}
                                            </strong>
                                        </p>
                                    </div>
                                    <div className="pt-1">
                                        <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${
                                            printInvoice.calculatedStatus === 'paid'
                                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                                : printInvoice.calculatedStatus === 'overdue'
                                                ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                                : 'bg-amber-100 text-amber-800 border border-amber-300'
                                        }`}>
                                            Status: {printInvoice.calculatedStatus?.replace('_', ' ')}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Client & Shoot Dossier */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200">
                                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                                        Billed To (Client Details)
                                    </span>
                                    <p className="font-bold text-sm text-slate-950 mt-1">
                                        {printInvoice.project?.client?.name || 'Valued Client'}
                                    </p>
                                    <p className="text-xs text-slate-600 mt-0.5">
                                        {printInvoice.project?.client?.address || 'Address on file'}
                                    </p>
                                    <p className="text-xs text-slate-600 mt-1">
                                        {[printInvoice.project?.client?.phone, printInvoice.project?.client?.email].filter(Boolean).join(' • ')}
                                    </p>
                                    {printInvoice.project?.client?.gstNumber && (
                                        <p className="text-xs font-mono font-semibold text-slate-800 mt-1.5 pt-1.5 border-t border-slate-200">
                                            Client GSTIN: <strong>{printInvoice.project.client.gstNumber}</strong>
                                        </p>
                                    )}
                                </div>

                                <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200">
                                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                                        Shoot & Project Details
                                    </span>
                                    <p className="font-bold text-sm text-slate-950 mt-1">
                                        {printInvoice.project?.name || 'Studio Photography Shoot'}
                                    </p>
                                    <p className="text-xs text-slate-600 mt-0.5">
                                        Package / Type: {printInvoice.project?.packageName || printInvoice.project?.projectType || 'Standard Assignment'}
                                    </p>
                                    {printInvoice.project?.projectCode && (
                                        <p className="text-xs font-mono text-slate-600 mt-1">
                                            Project Ref: <strong>{printInvoice.project.projectCode}</strong>
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Itemized Table */}
                            <div className="overflow-hidden rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
                                        <tr>
                                            <th className="py-3 px-4 w-12 text-center">#</th>
                                            <th className="py-3 px-4">Item & Description</th>
                                            <th className="py-3 px-4 text-center w-16">Qty</th>
                                            <th className="py-3 px-4 text-right w-28">Rate (₹)</th>
                                            <th className="py-3 px-4 text-right w-32">Amount (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 text-slate-800">
                                        {printInvoice.invoiceItems.map((item, index) => (
                                            <tr key={item.id} className="hover:bg-slate-50/50">
                                                <td className="py-3 px-4 text-center text-slate-500 font-mono">
                                                    {index + 1}
                                                </td>
                                                <td className="py-3 px-4 font-medium text-slate-900">
                                                    {item.description}
                                                </td>
                                                <td className="py-3 px-4 text-center font-mono">
                                                    {item.quantity}
                                                </td>
                                                <td className="py-3 px-4 text-right font-mono">
                                                    ₹{Number(item.unitPrice).toLocaleString('en-IN')}
                                                </td>
                                                <td className="py-3 px-4 text-right font-bold text-slate-900 font-mono">
                                                    ₹{Number(item.lineTotal).toLocaleString('en-IN')}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Summary & Totals Breakdown */}
                            <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-2">
                                <div className="sm:max-w-xs space-y-2 text-xs text-slate-600">
                                    <p className="font-bold text-slate-800 uppercase text-[10px] tracking-wider">
                                        Payment Instructions & Terms:
                                    </p>
                                    <p className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 text-[11px] leading-relaxed">
                                        {printInvoice.notes || 'Please transfer payment to our bank account or via UPI as per the agreed schedule. Cheques subject to realization.'}
                                    </p>
                                </div>

                                <div className="w-full sm:w-72 space-y-2 text-xs">
                                    <div className="flex justify-between py-1 text-slate-600">
                                        <span>Subtotal:</span>
                                        <span className="font-mono font-medium text-slate-900">
                                            ₹{Number(printInvoice.subtotal).toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                    {Number(printInvoice.discountAmount) > 0 && (
                                        <div className="flex justify-between py-1 text-emerald-700 font-medium">
                                            <span>Discount Applied:</span>
                                            <span className="font-mono">
                                                -₹{Number(printInvoice.discountAmount).toLocaleString('en-IN')}
                                            </span>
                                        </div>
                                    )}
                                    {Number(printInvoice.taxAmount) > 0 && (
                                        <div className="flex justify-between py-1 text-slate-700">
                                            <span>GST / Tax:</span>
                                            <span className="font-mono font-medium text-slate-900">
                                                +₹{Number(printInvoice.taxAmount).toLocaleString('en-IN')}
                                            </span>
                                        </div>
                                    )}
                                    <div className="flex justify-between py-2 border-t-2 border-slate-900 font-black text-base text-slate-950">
                                        <span>Total Amount:</span>
                                        <span className="font-mono">
                                            ₹{Number(printInvoice.totalAmount).toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                    <div className="flex justify-between py-1 text-emerald-700 font-semibold border-t border-slate-200">
                                        <span>Total Paid:</span>
                                        <span className="font-mono">
                                            ₹{Number(printInvoice.paidAmount).toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                    <div className="flex justify-between py-1.5 font-bold text-sm text-indigo-900 bg-indigo-50/80 px-3 rounded-lg border border-indigo-200">
                                        <span>Balance Outstanding:</span>
                                        <span className="font-mono">
                                            ₹{Number(printInvoice.outstandingAmount).toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Payment Receipts Ledger (if any) */}
                            {printInvoice.clientPayments?.length > 0 && (
                                <div className="pt-4 border-t border-slate-200 space-y-2">
                                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        Recorded Receipts & Payment History ({printInvoice.clientPayments.length})
                                    </h4>
                                    <div className="overflow-hidden rounded-xl border border-slate-200">
                                        <table className="w-full text-left text-xs">
                                            <thead className="bg-slate-50 text-slate-600 uppercase text-[9px] font-bold border-b border-slate-200">
                                                <tr>
                                                    <th className="py-2 px-3">Date</th>
                                                    <th className="py-2 px-3">Amount</th>
                                                    <th className="py-2 px-3">Mode & Reference</th>
                                                    <th className="py-2 px-3 text-right">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                                {printInvoice.clientPayments.map((p) => (
                                                    <tr key={p.id}>
                                                        <td className="py-2 px-3 text-slate-600">
                                                            {safeFormatDate(p.paymentDate, 'dd MMM yyyy')}
                                                        </td>
                                                        <td className="py-2 px-3 font-bold text-emerald-700 font-mono">
                                                            ₹{Number(p.amount).toLocaleString('en-IN')}
                                                        </td>
                                                        <td className="py-2 px-3 text-slate-600">
                                                            <span className="uppercase font-semibold">{p.paymentMethod}</span>
                                                            {p.transactionReference && ` • Ref: ${p.transactionReference}`}
                                                        </td>
                                                        <td className="py-2 px-3 text-right">
                                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase">
                                                                {p.status}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* Signatory & Legal Footer */}
                            <div className="pt-8 border-t border-slate-200 flex justify-between items-end gap-6 text-xs text-slate-500">
                                <div>
                                    <p className="text-[11px] text-slate-500">
                                        This is a computer-generated tax invoice issued in compliance with invoicing standards.
                                    </p>
                                    <p className="text-[10px] text-slate-400 mt-0.5">
                                        Powered by PhotoStudio OS • {printInvoice.studio?.name || activeStudio?.studioName}
                                    </p>
                                </div>

                                <div className="text-right space-y-12">
                                    <p className="font-semibold text-slate-800 text-xs">
                                        For {printInvoice.studio?.name || activeStudio?.studioName || 'Photography Studio'}
                                    </p>
                                    <div className="border-t border-slate-400 w-44 pt-1 text-center">
                                        <p className="text-[10px] uppercase font-bold text-slate-600">
                                            Authorized Signatory
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Screen-Only Bottom Footer Actions */}
                        <div className="flex justify-end gap-2.5 pt-2 print:hidden">
                            <button
                                type="button"
                                onClick={() => setPrintInvoice(null)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 cursor-pointer"
                            >
                                <Printer className="w-4 h-4" />
                                <span>Print / Save as PDF</span>
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Reverse Payment Modal */}
            <Modal
                isOpen={!!reversePaymentId}
                onClose={() => setReversePaymentId(null)}
                title="Reverse Payment Receipt"
                subtitle="This action will recalculate invoice balance and create an immutable audit record."
            >
                <form onSubmit={handleReversePayment} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                            Reason for Reversal / Adjustment *
                        </label>
                        <textarea
                            required
                            rows={3}
                            placeholder="e.g. Bank chargeback, payment entered under wrong client, cheque dishonoured..."
                            value={reversalReason}
                            onChange={(e) => setReversalReason(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                        <button
                            type="button"
                            onClick={() => setReversePaymentId(null)}
                            className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white"
                        >
                            Confirm Reversal
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Studio Export Modal */}
            <ExportModal
                isOpen={isExportModalOpen}
                onClose={() => setIsExportModalOpen(false)}
                defaultType="financial"
            />
        </div>
    );
};
