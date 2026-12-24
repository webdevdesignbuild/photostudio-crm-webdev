'use client';
import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { ExpenseCategorySelect } from './ExpenseCategorySelect';
import { api } from '../../api/client';
import { safeFormatDate } from '../../utils/date';
import { Upload } from 'lucide-react';

export const ExpenseForm = ({
    isOpen,
    onClose,
    onSuccess,
    projects = [],
    categories = [],
    onCategoryCreated,
    initialExpense = null,
    defaultProjectId = '',
}) => {
    const isEditing = Boolean(initialExpense?.id);

    const [form, setForm] = useState({
        projectId: '',
        eventId: '',
        categoryId: '',
        title: '',
        description: '',
        amount: '',
        paymentMethod: 'upi',
        expenseDate: safeFormatDate(new Date(), 'yyyy-MM-dd'),
        paidBy: '',
        receiptUrl: '',
        notes: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        setError('');
        if (initialExpense) {
            setForm({
                projectId: initialExpense.projectId || defaultProjectId || projects[0]?.id || '',
                eventId: initialExpense.eventId || '',
                categoryId: initialExpense.categoryId || categories[0]?.id || '',
                title: initialExpense.title || '',
                description: initialExpense.description || '',
                amount: initialExpense.amount !== undefined ? String(initialExpense.amount) : '',
                paymentMethod: initialExpense.paymentMethod || 'upi',
                expenseDate: initialExpense.expenseDate
                    ? safeFormatDate(initialExpense.expenseDate, 'yyyy-MM-dd')
                    : safeFormatDate(new Date(), 'yyyy-MM-dd'),
                paidBy: initialExpense.paidBy || '',
                receiptUrl: initialExpense.receiptUrl || '',
                notes: initialExpense.notes || '',
            });
        } else {
            setForm({
                projectId: defaultProjectId || projects[0]?.id || '',
                eventId: '',
                categoryId: categories[0]?.id || '',
                title: '',
                description: '',
                amount: '',
                paymentMethod: 'upi',
                expenseDate: safeFormatDate(new Date(), 'yyyy-MM-dd'),
                paidBy: '',
                receiptUrl: '',
                notes: '',
            });
        }
    }, [isOpen, initialExpense, defaultProjectId, projects, categories]);

    const selectedProject = projects.find((p) => p.id === form.projectId);
    const availableEvents = selectedProject?.projectEvents || [];

    const handleReceiptUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 500 * 1024) {
            setError('Receipt file size must be under 500 KB (or paste an external link).');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setForm((prev) => ({ ...prev, receiptUrl: String(reader.result || '') }));
        };
        reader.readAsDataURL(file);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        const numericAmount = parseFloat(form.amount);
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            setError('Please enter a valid expense amount greater than zero.');
            return;
        }
        if (!form.projectId) {
            setError('Please select a project / event.');
            return;
        }
        if (!form.categoryId) {
            setError('Please select an expense category.');
            return;
        }

        try {
            setSubmitting(true);
            const payload = {
                projectId: form.projectId,
                eventId: form.eventId || null,
                categoryId: form.categoryId,
                title: form.title.trim(),
                description: form.description.trim() || null,
                amount: numericAmount,
                paymentMethod: form.paymentMethod,
                expenseDate: form.expenseDate || null,
                paidBy: form.paidBy.trim() || null,
                receiptUrl: form.receiptUrl.trim() || null,
                notes: form.notes.trim() || null,
            };

            let saved;
            if (isEditing) {
                saved = await api.put(`/expenses/${initialExpense.id}`, payload);
            } else {
                saved = await api.post('/expenses', payload);
            }
            if (onSuccess) onSuccess(saved);
            onClose();
        } catch (err) {
            setError(err.message || 'Failed to save expense');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={isEditing ? 'Edit Event Expense' : 'Add Event Expense'}
            subtitle="Track project costs accurately to compute net profit and client statements."
            maxWidth="lg"
        >
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                {error && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 font-medium">
                        {error}
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">Project / Event *</label>
                        <select
                            required
                            value={form.projectId}
                            onChange={(e) => setForm({ ...form, projectId: e.target.value, eventId: '' })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                        >
                            <option value="">Select Project...</option>
                            {projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.name} ({p.client?.name || p.projectCode})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">
                            Shoot Sub-Event <span className="text-slate-500 font-normal">(Optional)</span>
                        </label>
                        <select
                            value={form.eventId}
                            onChange={(e) => setForm({ ...form, eventId: e.target.value })}
                            disabled={availableEvents.length === 0}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer disabled:opacity-50"
                        >
                            <option value="">All / Project-Wide Expense</option>
                            {availableEvents.map((evt) => (
                                <option key={evt.id} value={evt.id}>
                                    {evt.eventType} ({safeFormatDate(evt.eventDate, 'dd MMM yyyy')})
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div>
                    <label className="block font-semibold text-slate-300 mb-1">Expense Category *</label>
                    <ExpenseCategorySelect
                        categories={categories}
                        value={form.categoryId}
                        onChange={(catId) => setForm({ ...form, categoryId: catId })}
                        onCategoryCreated={onCategoryCreated}
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">Expense Title *</label>
                        <input
                            required
                            type="text"
                            placeholder="e.g. Second Shooter & Video Coverage"
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">Amount (₹) *</label>
                        <input
                            required
                            type="number"
                            step="0.01"
                            min="0.01"
                            placeholder="e.g. 9000"
                            value={form.amount}
                            onChange={(e) => setForm({ ...form, amount: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">Expense Date *</label>
                        <input
                            required
                            type="date"
                            value={form.expenseDate}
                            onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">Payment Method</label>
                        <select
                            value={form.paymentMethod}
                            onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                        >
                            <option value="upi">UPI</option>
                            <option value="cash">Cash</option>
                            <option value="bank_transfer">Bank Transfer</option>
                            <option value="card">Card</option>
                            <option value="other">Other</option>
                        </select>
                    </div>

                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">Paid By</label>
                        <input
                            type="text"
                            placeholder="e.g. Self / Studio Petty Cash"
                            value={form.paidBy}
                            onChange={(e) => setForm({ ...form, paidBy: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>
                </div>

                <div>
                    <label className="block font-semibold text-slate-300 mb-1">Description</label>
                    <input
                        type="text"
                        placeholder="Brief item breakdown visible on expense statements"
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">
                            Receipt / Attachment <span className="text-slate-500 font-normal">(Private, never public)</span>
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                placeholder="Paste URL or upload file"
                                value={form.receiptUrl}
                                onChange={(e) => setForm({ ...form, receiptUrl: e.target.value })}
                                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                            <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer flex items-center gap-1 shrink-0">
                                <Upload className="w-3.5 h-3.5" />
                                <span>Upload</span>
                                <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={handleReceiptUpload}
                                />
                            </label>
                        </div>
                    </div>

                    <div>
                        <label className="block font-semibold text-slate-300 mb-1">
                            Internal Notes <span className="text-slate-500 font-normal">(Private, never public)</span>
                        </label>
                        <input
                            type="text"
                            placeholder="Internal remarks or vendor phone"
                            value={form.notes}
                            onChange={(e) => setForm({ ...form, notes: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/25 disabled:opacity-50 cursor-pointer"
                    >
                        {submitting ? 'Saving...' : isEditing ? 'Update Expense' : 'Save Expense'}
                    </button>
                </div>
            </form>
        </Modal>
    );
};
