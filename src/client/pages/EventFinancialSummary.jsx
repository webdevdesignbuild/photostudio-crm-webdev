'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '../api/client';
import {
    ArrowLeft,
    Plus,
    Share2,
    FileText,
    Calendar,
    User,
    Wallet,
} from 'lucide-react';
import { formatINR } from '../utils/currency';
import { safeFormatDate } from '../utils/date';
import { ExpenseSummaryCards } from '../components/expenses/ExpenseSummaryCards';
import { ProfitCalculationCard } from '../components/expenses/ProfitCalculationCard';
import { ExpenseBreakdownChart } from '../components/expenses/ExpenseBreakdownChart';
import { ExpenseTable } from '../components/expenses/ExpenseTable';
import { ExpenseForm } from '../components/expenses/ExpenseForm';
import { ShareExpenseModal } from '../components/expenses/ShareExpenseModal';
import { UpiPaymentCard } from '../components/expenses/UpiPaymentCard';
import { Modal } from '../components/common/Modal';
import { ExpensePDFGenerator } from '../components/expenses/ExpensePDFGenerator';

export const EventFinancialSummary = () => {
    const { id } = useParams();
    const [data, setData] = useState(null);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);

    const [isExpenseFormOpen, setIsExpenseFormOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState(null);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [isPdfOpen, setIsPdfOpen] = useState(false);

    const fetchSummary = async () => {
        try {
            setLoading(true);
            const [sumRes, catRes] = await Promise.all([
                api.get(`/projects/${id}/financial-summary`),
                api.get('/expenses/categories'),
            ]);
            setData(sumRes);
            setCategories(Array.isArray(catRes) ? catRes : []);
        } catch (err) {
            console.error('Failed to load event financial summary:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSummary();
    }, [id]);

    const handleDuplicateExpense = async (exp) => {
        try {
            await api.post(`/expenses/${exp.id}/duplicate`);
            fetchSummary();
        } catch (err) {
            alert(err.message || 'Failed to duplicate expense');
        }
    };

    const handleDeleteExpense = async (exp) => {
        if (!window.confirm(`Delete expense "${exp.title}" (${formatINR(exp.amount)})?`)) return;
        try {
            await api.delete(`/expenses/${exp.id}`);
            fetchSummary();
        } catch (err) {
            alert(err.message || 'Failed to delete expense');
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[50vh]">
                <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
            </div>
        );
    }

    if (!data?.project) {
        return <div className="text-center py-12 text-slate-400">Event / Project not found.</div>;
    }

    const { studio, project, summary, expenses = [], shares = [], paymentRequests = [] } = data;
    const primaryEvent = project.projectEvents?.[0] || null;
    const latestActiveShare = shares.find((s) => s.isActive);
    const publicShareUrl = latestActiveShare
        ? `${window.location.origin}/shared/event/${latestActiveShare.shareToken}`
        : '';

    return (
        <div className="space-y-6 font-sans">
            <div className="flex items-center justify-between flex-wrap gap-3">
                <Link
                    href={`/projects/${project.id}`}
                    className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Project Detail
                </Link>

                <Link
                    href="/expenses"
                    className="text-xs font-semibold text-indigo-400 hover:underline"
                >
                    All Workspace Expenses →
                </Link>
            </div>

            {/* Event Financial Header */}
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-mono font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-0.5 rounded-md">
                            EVENT FINANCIAL SUMMARY
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">{project.projectCode}</span>
                    </div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">{project.name}</h1>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                        <span className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-indigo-400" />
                            Client: <strong className="text-white">{project.client?.name}</strong>
                        </span>
                        <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-sky-400" />
                            Event Date:{' '}
                            <strong className="text-white">
                                {safeFormatDate(primaryEvent?.eventDate || project.bookingDate || project.createdAt, 'dd MMMM yyyy')}
                            </strong>
                        </span>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setIsPdfOpen(true)}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    >
                        <FileText className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Download PDF</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsShareOpen(true)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 cursor-pointer"
                    >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share Expense Summary</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setEditingExpense(null);
                            setIsExpenseFormOpen(true);
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 shadow-lg shadow-indigo-600/25 cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add Expense</span>
                    </button>
                </div>
            </div>

            {/* 5 Summary KPI Cards */}
            <ExpenseSummaryCards summary={summary} />

            {/* Profit Calculation & Graphical Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ProfitCalculationCard summary={summary} />
                <ExpenseBreakdownChart
                    breakdown={summary?.categoryBreakdown || []}
                    totalExpenses={summary?.totalExpenses || 0}
                />
            </div>

            {/* Itemized Event Expenses */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <Wallet className="w-5 h-5 text-rose-400" />
                        Itemized Event Expenses ({expenses.length})
                    </h2>
                    <button
                        type="button"
                        onClick={() => {
                            setEditingExpense(null);
                            setIsExpenseFormOpen(true);
                        }}
                        className="text-xs font-semibold text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" /> Add Expense
                    </button>
                </div>

                <ExpenseTable
                    expenses={expenses}
                    showProjectColumn={false}
                    onEdit={(exp) => {
                        setEditingExpense(exp);
                        setIsExpenseFormOpen(true);
                    }}
                    onDuplicate={handleDuplicateExpense}
                    onDelete={handleDeleteExpense}
                />
            </div>

            {/* UPI Payment QR Code Request & Verification */}
            <UpiPaymentCard
                project={project}
                studio={studio}
                summary={summary}
                paymentRequests={paymentRequests}
                onPaymentUpdated={fetchSummary}
            />

            {/* Modals */}
            <ExpenseForm
                isOpen={isExpenseFormOpen}
                onClose={() => {
                    setIsExpenseFormOpen(false);
                    setEditingExpense(null);
                }}
                onSuccess={fetchSummary}
                projects={[project]}
                categories={categories}
                onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
                initialExpense={editingExpense}
                defaultProjectId={project.id}
            />

            <ShareExpenseModal
                isOpen={isShareOpen}
                onClose={() => setIsShareOpen(false)}
                studio={studio}
                project={project}
                expenses={expenses}
                summary={summary}
                shares={shares}
                paymentRequests={paymentRequests}
                onSharesUpdated={fetchSummary}
            />

            <Modal
                isOpen={isPdfOpen}
                onClose={() => setIsPdfOpen(false)}
                title={`Expense Statement PDF: ${project.name}`}
                subtitle="Clean A4 statement with Indian Rupee formatting & UPI QR code."
                maxWidth="2xl"
            >
                <ExpensePDFGenerator
                    studio={studio}
                    project={project}
                    expenses={expenses}
                    summary={summary}
                    publicShareUrl={publicShareUrl}
                    paymentRequest={paymentRequests.find((pr) => pr.paymentStatus === 'pending') || null}
                    showProfitOnPdf
                />
            </Modal>
        </div>
    );
};
