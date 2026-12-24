'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
    Wallet,
    Plus,
    Search,
    Download,
    FileText,
    RotateCcw,
    ArrowUpRight,
} from 'lucide-react';
import { formatINR } from '../utils/currency';
import { ExpenseForm } from '../components/expenses/ExpenseForm';
import { ExpenseTable } from '../components/expenses/ExpenseTable';
import { ExpenseBreakdownChart } from '../components/expenses/ExpenseBreakdownChart';
import { Modal } from '../components/common/Modal';
import { ExpensePDFGenerator } from '../components/expenses/ExpensePDFGenerator';

export const ExpenseManager = () => {
    const { activeStudio } = useAuth();
    const [expenses, setExpenses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [totalExpenses, setTotalExpenses] = useState(0);

    // Filters
    const [search, setSearch] = useState('');
    const [projectId, setProjectId] = useState('all');
    const [categoryId, setCategoryId] = useState('all');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    // Form Modal
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState(null);

    // PDF Preview Modal
    const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
    const [exportingCsv, setExportingCsv] = useState(false);

    const fetchDependencies = async () => {
        try {
            const [catRes, projRes] = await Promise.all([
                api.get('/expenses/categories'),
                api.get('/projects?limit=100'),
            ]);
            setCategories(Array.isArray(catRes) ? catRes : []);
            setProjects(projRes?.data || []);
        } catch (err) {
            console.error('Failed to load expense manager dependencies:', err);
        }
    };

    const fetchExpenses = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (projectId !== 'all') params.append('projectId', projectId);
            if (categoryId !== 'all') params.append('categoryId', categoryId);
            if (startDate) params.append('startDate', startDate);
            if (endDate) params.append('endDate', endDate);
            if (search.trim()) params.append('search', search.trim());

            const res = await api.get(`/expenses?${params.toString()}`);
            setExpenses(res?.data || []);
            setTotalExpenses(res?.summary?.totalExpenses || 0);
        } catch (err) {
            console.error('Failed to load expenses:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDependencies();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchExpenses();
        }, 250);
        return () => clearTimeout(timer);
    }, [projectId, categoryId, startDate, endDate, search]);

    const handleDuplicate = async (exp) => {
        try {
            await api.post(`/expenses/${exp.id}/duplicate`);
            fetchExpenses();
        } catch (err) {
            alert(err.message || 'Failed to duplicate expense');
        }
    };

    const handleDelete = async (exp) => {
        if (!window.confirm(`Delete expense "${exp.title}" (${formatINR(exp.amount)})?`)) return;
        try {
            await api.delete(`/expenses/${exp.id}`);
            fetchExpenses();
        } catch (err) {
            alert(err.message || 'Failed to delete expense');
        }
    };

    const handleExportCsv = async () => {
        try {
            setExportingCsv(true);
            const token = localStorage.getItem('photostudio_token');
            const studioId = localStorage.getItem('photostudio_active_studio_id');
            const params = new URLSearchParams();
            if (projectId !== 'all') params.append('projectId', projectId);
            if (categoryId !== 'all') params.append('categoryId', categoryId);
            if (startDate) params.append('startDate', startDate);
            if (endDate) params.append('endDate', endDate);
            if (search.trim()) params.append('search', search.trim());

            const response = await fetch(`/api/expenses/export?${params.toString()}`, {
                headers: {
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    ...(studioId ? { 'x-studio-id': studioId } : {}),
                },
            });
            if (!response.ok) throw new Error('Export failed');
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `event_expenses_${Date.now()}.csv`;
            a.click();
            URL.revokeObjectURL(url);
        } catch (err) {
            alert(err.message || 'Failed to export expenses CSV');
        } finally {
            setExportingCsv(false);
        }
    };

    const categoryBreakdown = useMemo(() => {
        const map = new Map();
        for (const exp of expenses) {
            const key = exp.categoryId || 'other';
            if (!map.has(key)) {
                map.set(key, {
                    categoryId: key,
                    categoryName: exp.category?.name || 'Other Expenses',
                    color: exp.category?.color || '#6366f1',
                    amount: 0,
                    count: 0,
                });
            }
            const entry = map.get(key);
            entry.amount = Number((entry.amount + Number(exp.amount || 0)).toFixed(2));
            entry.count += 1;
        }
        return Array.from(map.values())
            .map((c) => ({
                ...c,
                percentage: totalExpenses > 0 ? Number(((c.amount / totalExpenses) * 100).toFixed(1)) : 0,
            }))
            .sort((a, b) => b.amount - a.amount);
    }, [expenses, totalExpenses]);

    const selectedProjectObj = projects.find((p) => p.id === projectId) || null;
    const pdfProjectData = selectedProjectObj || {
        name: 'All Event Expenses Report',
        projectCode: 'EXP-REPORT',
        client: { name: activeStudio?.studioName || 'Workspace' },
    };

    return (
        <div className="space-y-6 font-sans">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                        <Wallet className="w-6 h-6 text-indigo-400" />
                        Event Expense Manager
                    </h1>
                    <p className="text-sm text-slate-400">
                        Record project & event expenses, manage categories, export CSVs, and generate PDF reports.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        disabled={exportingCsv}
                        onClick={handleExportCsv}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>{exportingCsv ? 'Exporting...' : 'Export CSV'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsPdfModalOpen(true)}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    >
                        <FileText className="w-3.5 h-3.5 text-indigo-400" />
                        <span>PDF Report</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setEditingExpense(null);
                            setIsFormOpen(true);
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 shadow-lg shadow-indigo-600/25 cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add Expense</span>
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                <div className="relative lg:col-span-2">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                    <input
                        type="text"
                        placeholder="Search expenses, vendor, project..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                </div>

                <select
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white cursor-pointer"
                >
                    <option value="all">All Projects / Events</option>
                    {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                            {p.name}
                        </option>
                    ))}
                </select>

                <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white cursor-pointer"
                >
                    <option value="all">All Categories</option>
                    {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                            {c.name}
                        </option>
                    ))}
                </select>

                <input
                    type="date"
                    title="Start Date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />

                <div className="flex items-center gap-2">
                    <input
                        type="date"
                        title="End Date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white min-w-0"
                    />
                    {(search || projectId !== 'all' || categoryId !== 'all' || startDate || endDate) && (
                        <button
                            type="button"
                            title="Reset filters"
                            onClick={() => {
                                setSearch('');
                                setProjectId('all');
                                setCategoryId('all');
                                setStartDate('');
                                setEndDate('');
                            }}
                            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Summary Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col justify-between space-y-4">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Filtered Total Expenses
                        </span>
                        <p className="text-3xl font-black text-rose-400 font-mono mt-2">
                            {formatINR(totalExpenses)}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                            Across {expenses.length} recorded expense item(s)
                        </p>
                    </div>

                    {selectedProjectObj && (
                        <Link
                            href={`/projects/${selectedProjectObj.id}/financials`}
                            className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/20 text-xs font-semibold flex items-center justify-between transition-colors"
                        >
                            <span>Open Full Event Financial Summary</span>
                            <ArrowUpRight className="w-4 h-4" />
                        </Link>
                    )}
                </div>

                <div className="lg:col-span-2">
                    <ExpenseBreakdownChart breakdown={categoryBreakdown} totalExpenses={totalExpenses} />
                </div>
            </div>

            {/* Expenses Table */}
            <ExpenseTable
                expenses={expenses}
                loading={loading}
                showProjectColumn
                onEdit={(exp) => {
                    setEditingExpense(exp);
                    setIsFormOpen(true);
                }}
                onDuplicate={handleDuplicate}
                onDelete={handleDelete}
            />

            {/* Add / Edit Expense Modal */}
            <ExpenseForm
                isOpen={isFormOpen}
                onClose={() => {
                    setIsFormOpen(false);
                    setEditingExpense(null);
                }}
                onSuccess={fetchExpenses}
                projects={projects}
                categories={categories}
                onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
                initialExpense={editingExpense}
                defaultProjectId={projectId !== 'all' ? projectId : ''}
            />

            {/* Expense Report PDF Modal */}
            <Modal
                isOpen={isPdfModalOpen}
                onClose={() => setIsPdfModalOpen(false)}
                title="Event Expense PDF Report"
                subtitle="Formatted Indian Rupee expense statement ready for download or WhatsApp."
                maxWidth="2xl"
            >
                <ExpensePDFGenerator
                    studio={{
                        name: activeStudio?.studioName,
                        logoUrl: activeStudio?.logoUrl,
                        upiId: activeStudio?.upiId,
                        upiPayeeName: activeStudio?.upiPayeeName,
                        city: activeStudio?.city,
                        phone: activeStudio?.phone,
                        email: activeStudio?.email,
                        address: activeStudio?.address,
                    }}
                    project={pdfProjectData}
                    expenses={expenses}
                    summary={{
                        totalRevenue: Number(selectedProjectObj?.quotedAmount || 0),
                        totalExpenses,
                        paymentReceived: selectedProjectObj?.metrics?.totalPaid || 0,
                        paymentPending: selectedProjectObj?.metrics?.outstandingBalance || 0,
                        netProfit: Number(selectedProjectObj?.quotedAmount || 0) - totalExpenses,
                    }}
                />
            </Modal>
        </div>
    );
};
