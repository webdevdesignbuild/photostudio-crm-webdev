'use client';
import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import {
    Download,
    Calendar,
    FileSpreadsheet,
    Receipt,
    Camera,
    Users,
    CheckCircle2,
    Filter,
    Clock,
    Sparkles,
    Wallet,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const ExportModal = ({
    isOpen,
    onClose,
    defaultType = 'financial', // 'financial' | 'shoots' | 'clients'
}) => {
    const { activeStudio } = useAuth();
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1; // 1-12

    const [type, setType] = useState(defaultType);
    const [period, setPeriod] = useState('fy'); // 'fy' | 'year' | 'month' | 'quarter' | 'custom' | 'all'
    const [year, setYear] = useState(currentYear);
    const [month, setMonth] = useState(currentMonth);
    const [quarter, setQuarter] = useState(1);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [downloading, setDownloading] = useState(false);
    const [previewCount, setPreviewCount] = useState(null);
    const [checkingCount, setCheckingCount] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setType(defaultType);
        }
    }, [isOpen, defaultType]);

    // Live preview count query
    useEffect(() => {
        if (!isOpen) return;
        const fetchCount = async () => {
            try {
                setCheckingCount(true);
                const params = new URLSearchParams({
                    type,
                    period,
                    year: String(year),
                    month: String(month),
                    quarter: String(quarter),
                    format: 'json',
                });
                if (period === 'custom' && startDate && endDate) {
                    params.append('startDate', startDate);
                    params.append('endDate', endDate);
                }
                const res = await api.get(`/reports/export?${params.toString()}`);
                setPreviewCount(res.count ?? 0);
            } catch {
                setPreviewCount(null);
            } finally {
                setCheckingCount(false);
            }
        };

        const timer = setTimeout(fetchCount, 250);
        return () => clearTimeout(timer);
    }, [isOpen, type, period, year, month, quarter, startDate, endDate]);

    const handleDownload = async () => {
        try {
            setDownloading(true);
            const token = localStorage.getItem('photostudio_token');
            const studioId = localStorage.getItem('photostudio_active_studio_id');

            const params = new URLSearchParams({
                type,
                period,
                year: String(year),
                month: String(month),
                quarter: String(quarter),
                format: 'csv',
            });
            if (period === 'custom' && startDate && endDate) {
                params.append('startDate', startDate);
                params.append('endDate', endDate);
            }

            const response = await fetch(`/api/reports/export?${params.toString()}`, {
                method: 'GET',
                headers: {
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    ...(studioId ? { 'x-studio-id': studioId } : {}),
                },
            });

            if (!response.ok) {
                throw new Error(`Export failed with status ${response.status}`);
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const studioPrefix = (activeStudio?.studioSlug || activeStudio?.studioName || 'photostudio')
                .toLowerCase()
                .replace(/[^a-z0-9]/g, '_');
            a.download = `${studioPrefix}_${type}_${period}_${Date.now()}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            onClose();
        } catch (err) {
            console.error('Export download error:', err);
            alert(err.message || 'Failed to download export file. Please try again.');
        } finally {
            setDownloading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Export Studio Data & Tax Reports"
            subtitle="Download formatted CSV records compatible with Microsoft Excel, Google Sheets, Tally & Zoho Books."
            maxWidth="xl"
        >
            <div className="space-y-6 text-xs font-sans">
                {/* 1. Choose Data Category */}
                <div>
                    <label className="block text-slate-300 font-semibold mb-2 uppercase text-[11px] tracking-wider">
                        1. Select Report Type
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <button
                            type="button"
                            onClick={() => setType('financial')}
                            className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                                type === 'financial'
                                    ? 'bg-indigo-600/15 border-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-900'
                            }`}
                        >
                            <div className="flex items-center justify-between w-full mb-2">
                                <Receipt className={`w-5 h-5 ${type === 'financial' ? 'text-indigo-400' : 'text-slate-500'}`} />
                                {type === 'financial' && <CheckCircle2 className="w-4 h-4 text-indigo-400" />}
                            </div>
                            <span className="font-bold text-sm text-white block">Tax & GST Ledger</span>
                            <span className="text-[11px] text-slate-400 mt-1 leading-snug">
                                Invoices, GSTIN, taxable subtotal, tax amount, payments, and balances.
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setType('shoots')}
                            className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                                type === 'shoots'
                                    ? 'bg-indigo-600/15 border-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-900'
                            }`}
                        >
                            <div className="flex items-center justify-between w-full mb-2">
                                <Camera className={`w-5 h-5 ${type === 'shoots' ? 'text-indigo-400' : 'text-slate-500'}`} />
                                {type === 'shoots' && <CheckCircle2 className="w-4 h-4 text-indigo-400" />}
                            </div>
                            <span className="font-bold text-sm text-white block">Shoots & Operations</span>
                            <span className="text-[11px] text-slate-400 mt-1 leading-snug">
                                Project bookings, shoot dates, venues, packages, and assigned crew.
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setType('clients')}
                            className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                                type === 'clients'
                                    ? 'bg-indigo-600/15 border-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-900'
                            }`}
                        >
                            <div className="flex items-center justify-between w-full mb-2">
                                <Users className={`w-5 h-5 ${type === 'clients' ? 'text-indigo-400' : 'text-slate-500'}`} />
                                {type === 'clients' && <CheckCircle2 className="w-4 h-4 text-indigo-400" />}
                            </div>
                            <span className="font-bold text-sm text-white block">Clients Master</span>
                            <span className="text-[11px] text-slate-400 mt-1 leading-snug">
                                Client phone, email, address, GSTIN, lifetime spend, and outstanding dues.
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setType('expenses')}
                            className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                                type === 'expenses'
                                    ? 'bg-indigo-600/15 border-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-900'
                            }`}
                        >
                            <div className="flex items-center justify-between w-full mb-2">
                                <Wallet className={`w-5 h-5 ${type === 'expenses' ? 'text-indigo-400' : 'text-slate-500'}`} />
                                {type === 'expenses' && <CheckCircle2 className="w-4 h-4 text-indigo-400" />}
                            </div>
                            <span className="font-bold text-sm text-white block">Event Expenses</span>
                            <span className="text-[11px] text-slate-400 mt-1 leading-snug">
                                Itemized project & event expenses, categories, payment modes & notes.
                            </span>
                        </button>
                    </div>
                </div>

                {/* 2. Choose Time Period Filter */}
                <div>
                    <label className="block text-slate-300 font-semibold mb-2 uppercase text-[11px] tracking-wider">
                        2. Time Period Filter
                    </label>
                    <div className="flex flex-wrap gap-2 mb-3">
                        <button
                            type="button"
                            onClick={() => setPeriod('fy')}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                                period === 'fy'
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            Financial Year (FY)
                        </button>
                        <button
                            type="button"
                            onClick={() => setPeriod('year')}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                                period === 'year'
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            Calendar Year
                        </button>
                        <button
                            type="button"
                            onClick={() => setPeriod('month')}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                                period === 'month'
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            Monthly
                        </button>
                        <button
                            type="button"
                            onClick={() => setPeriod('quarter')}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                                period === 'quarter'
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            Quarterly (Q1-Q4)
                        </button>
                        <button
                            type="button"
                            onClick={() => setPeriod('custom')}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                                period === 'custom'
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            Custom Range
                        </button>
                        <button
                            type="button"
                            onClick={() => setPeriod('all')}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                                period === 'all'
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            All Time History
                        </button>
                    </div>

                    {/* Dynamic Sub-filters based on period */}
                    <div className="p-4 bg-slate-900/60 rounded-xl border border-slate-800 space-y-3">
                        {period === 'fy' && (
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                <label className="text-slate-400 shrink-0 font-medium">Select Financial Year:</label>
                                <select
                                    value={year}
                                    onChange={(e) => setYear(Number(e.target.value))}
                                    className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value={2026}>FY 2026-27 (1 Apr 2026 - 31 Mar 2027)</option>
                                    <option value={2025}>FY 2025-26 (1 Apr 2025 - 31 Mar 2026)</option>
                                    <option value={2024}>FY 2024-25 (1 Apr 2024 - 31 Mar 2025)</option>
                                    <option value={2023}>FY 2023-24 (1 Apr 2023 - 31 Mar 2024)</option>
                                </select>
                                <span className="text-[11px] text-slate-500">Essential for Indian CA & GST returns</span>
                            </div>
                        )}

                        {period === 'year' && (
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                <label className="text-slate-400 shrink-0 font-medium">Select Calendar Year:</label>
                                <select
                                    value={year}
                                    onChange={(e) => setYear(Number(e.target.value))}
                                    className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                                >
                                    <option value={2026}>2026 (Jan 1 - Dec 31)</option>
                                    <option value={2025}>2025 (Jan 1 - Dec 31)</option>
                                    <option value={2024}>2024 (Jan 1 - Dec 31)</option>
                                    <option value={2023}>2023 (Jan 1 - Dec 31)</option>
                                </select>
                            </div>
                        )}

                        {period === 'month' && (
                            <div className="flex flex-wrap items-center gap-3">
                                <div>
                                    <label className="text-slate-400 block mb-1">Month:</label>
                                    <select
                                        value={month}
                                        onChange={(e) => setMonth(Number(e.target.value))}
                                        className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value={1}>January</option>
                                        <option value={2}>February</option>
                                        <option value={3}>March</option>
                                        <option value={4}>April</option>
                                        <option value={5}>May</option>
                                        <option value={6}>June</option>
                                        <option value={7}>July</option>
                                        <option value={8}>August</option>
                                        <option value={9}>September</option>
                                        <option value={10}>October</option>
                                        <option value={11}>November</option>
                                        <option value={12}>December</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-slate-400 block mb-1">Year:</label>
                                    <select
                                        value={year}
                                        onChange={(e) => setYear(Number(e.target.value))}
                                        className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value={2026}>2026</option>
                                        <option value={2025}>2025</option>
                                        <option value={2024}>2024</option>
                                    </select>
                                </div>
                            </div>
                        )}

                        {period === 'quarter' && (
                            <div className="flex flex-wrap items-center gap-3">
                                <div>
                                    <label className="text-slate-400 block mb-1">Quarter:</label>
                                    <select
                                        value={quarter}
                                        onChange={(e) => setQuarter(Number(e.target.value))}
                                        className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value={1}>Q1 (April - June)</option>
                                        <option value={2}>Q2 (July - September)</option>
                                        <option value={3}>Q3 (October - December)</option>
                                        <option value={4}>Q4 (January - March)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-slate-400 block mb-1">Base Year:</label>
                                    <select
                                        value={year}
                                        onChange={(e) => setYear(Number(e.target.value))}
                                        className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value={2026}>2026</option>
                                        <option value={2025}>2025</option>
                                        <option value={2024}>2024</option>
                                    </select>
                                </div>
                            </div>
                        )}

                        {period === 'custom' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-slate-400 block mb-1 font-medium">From Date:</label>
                                    <input
                                        type="date"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="text-slate-400 block mb-1 font-medium">To Date:</label>
                                    <input
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                            </div>
                        )}

                        {period === 'all' && (
                            <p className="text-slate-400 text-xs">
                                Complete historical records across all studio operations with no date restrictions.
                            </p>
                        )}
                    </div>
                </div>

                {/* 3. Summary & Live Counter */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <div>
                        <span className="text-[10px] uppercase font-bold text-slate-500 block">Matched Records</span>
                        <div className="flex items-center gap-2 mt-0.5">
                            {checkingCount ? (
                                <span className="text-sm font-semibold text-slate-400">Calculating...</span>
                            ) : (
                                <span className="text-base font-extrabold text-white">
                                    {previewCount !== null ? `${previewCount} records` : 'Ready to export'}
                                </span>
                            )}
                            <span className="text-[11px] text-emerald-400 font-medium">
                                • UTF-8 CSV with Excel & Tally encoding
                            </span>
                        </div>
                    </div>
                    <div className="hidden sm:block text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-500 block">Studio Tenant</span>
                        <span className="text-xs font-semibold text-slate-300">
                            {activeStudio?.studioName || 'Photography Studio'}
                        </span>
                    </div>
                </div>

                {/* Modal Footer Actions */}
                <div className="flex justify-end items-center gap-2.5 pt-2 border-t border-slate-800">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleDownload}
                        disabled={downloading || (period === 'custom' && (!startDate || !endDate))}
                        className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-2 cursor-pointer"
                    >
                        <Download className="w-4 h-4" />
                        <span>{downloading ? 'Generating CSV...' : 'Download CSV Export'}</span>
                    </button>
                </div>
            </div>
        </Modal>
    );
};

