'use client';
import React, { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '../api/client';
import {
    Crown,
    Building,
    DollarSign,
    Users,
    FolderKanban,
    Calendar,
    Search,
    Filter,
    Plus,
    CheckCircle2,
    XCircle,
    AlertTriangle,
    Clock,
    RefreshCw,
    Shield,
    Sliders,
    ArrowUpRight,
    Edit3,
    Archive,
    History,
    Receipt,
    FileText,
    ChevronDown,
    ChevronRight,
    Eye,
    EyeOff,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { PhoneInput } from '../components/common/PhoneInput';
import { validateEmail, validatePhone } from '../utils/validation';
import { safeFormatDate, safeToISOString } from '../utils/date';

export const SaasAdmin = () => {
    const searchParams = useSearchParams();
    const router = useRouter();
    const activeTab = searchParams.get('tab') || 'overview';
    const setActiveTab = (tab) => router.push(`/saas-admin?tab=${tab}`);

    // Overview state
    const [overviewData, setOverviewData] = useState(null);
    const [overviewLoading, setOverviewLoading] = useState(true);

    // Studios state
    const [studios, setStudios] = useState([]);
    const [studiosTotal, setStudiosTotal] = useState(0);
    const [studiosLoading, setStudiosLoading] = useState(false);
    const [studioSearch, setStudioSearch] = useState('');
    const [studioStatusFilter, setStudioStatusFilter] = useState('all');
    const [studioPage, setStudioPage] = useState(1);
    const [expandedStudioRows, setExpandedStudioRows] = useState(new Set());

    const toggleStudioRow = (id) => {
        setExpandedStudioRows((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    // Plans state
    const [plans, setPlans] = useState([]);
    const [plansLoading, setPlansLoading] = useState(false);

    // Platform settings state
    const [settings, setSettings] = useState(null);
    const [settingsLoading, setSettingsLoading] = useState(false);
    const [settingsSaving, setSettingsSaving] = useState(false);
    const [settingsSaved, setSettingsSaved] = useState(false);

    // Modals
    const [selectedStudio, setSelectedStudio] = useState(null);
    const [showCreateStudioModal, setShowCreateStudioModal] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [showChangePlanModal, setShowChangePlanModal] = useState(false);
    const [showExtendModal, setShowExtendModal] = useState(false);
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [showRecordPaymentModal, setShowRecordPaymentModal] = useState(false);
    const [showPlanModal, setShowPlanModal] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);
    const [selectedPaymentForAction, setSelectedPaymentForAction] = useState(null);

    // Modal form state
    const [actionReason, setActionReason] = useState('');
    const [newPlanId, setNewPlanId] = useState('');
    const [keepAgreedPrice, setKeepAgreedPrice] = useState(true);
    const [newEndsAt, setNewEndsAt] = useState('');
    const [complimentaryDays, setComplimentaryDays] = useState(0);
    const [newStudioStatus, setNewStudioStatus] = useState('active');

    // Manual payment form
    const [manualPaymentForm, setManualPaymentForm] = useState({
        amount: '',
        paymentMethod: 'upi',
        reference: '',
        notes: '',
    });

    // Create studio form
    const [createStudioErrors, setCreateStudioErrors] = useState({});
    const [settingsErrors, setSettingsErrors] = useState({});
    const [createStudioForm, setCreateStudioForm] = useState({
        studioName: '',
        studioSlug: '',
        studioEmail: '',
        studioPhone: '',
        address: '',
        city: 'Bengaluru',
        ownerName: '',
        ownerEmail: '',
        password: 'Password@123',
        planId: '',
        billingInterval: 'yearly',
        customPrice: '',
        complimentaryDays: 0,
        isPrePaid: true,
    });

    // Plan form
    const [planForm, setPlanForm] = useState({
        name: '',
        slug: '',
        description: '',
        price: 19999,
        currency: 'INR',
        billingInterval: 'yearly',
        trialDays: 14,
        maxStaff: 5,
        maxProjects: 50,
        maxStorageLinks: 100,
        features: ['Full Shoot Workflow', 'Email Reminders', 'Client Galleries'],
        featuresText: 'Full Shoot Workflow\nEmail Reminders\nClient Galleries',
        sortOrder: 1,
        isActive: true,
    });

    // Load Overview Data
    const fetchOverview = async () => {
        try {
            setOverviewLoading(true);
            const res = await api.get('/saas/overview');
            setOverviewData(res);
        } catch (err) {
            console.error('Failed to load overview:', err);
        } finally {
            setOverviewLoading(false);
        }
    };

    // Load Studios Data
    const fetchStudios = async () => {
        try {
            setStudiosLoading(true);
            const params = new URLSearchParams({
                page: String(studioPage),
                limit: '15',
                ...(studioStatusFilter !== 'all' ? { status: studioStatusFilter } : {}),
                ...(studioSearch ? { search: studioSearch } : {}),
            });
            const res = await api.get(`/saas/studios?${params.toString()}`);
            setStudios(res.data || []);
            setStudiosTotal(res.pagination?.total || 0);
        } catch (err) {
            console.error('Failed to load studios:', err);
        } finally {
            setStudiosLoading(false);
        }
    };

    // Load Plans Data
    const fetchPlans = async () => {
        try {
            setPlansLoading(true);
            const res = await api.get('/saas/plans');
            setPlans(res || []);
        } catch (err) {
            console.error('Failed to load plans:', err);
        } finally {
            setPlansLoading(false);
        }
    };

    // Load Settings Data
    const fetchSettings = async () => {
        try {
            setSettingsLoading(true);
            const res = await api.get('/saas/platform-settings');
            setSettings(res);
        } catch (err) {
            console.error('Failed to load platform settings:', err);
        } finally {
            setSettingsLoading(false);
        }
    };

    useEffect(() => {
        fetchOverview();
    }, []);

    useEffect(() => {
        if (activeTab === 'studios') fetchStudios();
        if (activeTab === 'plans') fetchPlans();
        if (activeTab === 'settings') fetchSettings();
    }, [activeTab, studioPage, studioStatusFilter]);

    // Handle Studio Detail Drawer
    const handleOpenStudioDetail = async (studioId) => {
        try {
            const res = await api.get(`/saas/studios/${studioId}`);
            setSelectedStudio(res);
            setShowDetailModal(true);
        } catch (err) {
            alert(err.message || 'Failed to load studio details');
        }
    };

    // Handle Extend Subscription
    const handleExtendSubscription = async (e) => {
        e.preventDefault();
        if (!actionReason.trim()) {
            alert('A mandatory reason is required for subscription audit compliance.');
            return;
        }

        try {
            await api.post(`/saas/studios/${selectedStudio.id}/subscription/extend`, {
                newEndsAt,
                complimentaryDays: Number(complimentaryDays),
                reason: actionReason,
            });
            alert('Subscription extended successfully!');
            setShowExtendModal(false);
            setActionReason('');
            fetchStudios();
            fetchOverview();
        } catch (err) {
            alert(err.message || 'Failed to extend subscription');
        }
    };

    // Handle Change Plan
    const handleChangePlan = async (e) => {
        e.preventDefault();
        if (!actionReason.trim()) {
            alert('A mandatory reason is required for subscription audit compliance.');
            return;
        }

        try {
            await api.post(`/saas/studios/${selectedStudio.id}/subscription/plan`, {
                newPlanId,
                keepAgreedPrice,
                reason: actionReason,
            });
            alert('Studio plan updated successfully!');
            setShowChangePlanModal(false);
            setActionReason('');
            fetchStudios();
            fetchOverview();
        } catch (err) {
            alert(err.message || 'Failed to change plan');
        }
    };

    // Handle Update Status
    const handleUpdateStatus = async (e) => {
        e.preventDefault();
        if (!actionReason.trim()) {
            alert('A mandatory reason is required to change studio status.');
            return;
        }

        try {
            await api.patch(`/saas/studios/${selectedStudio.id}/status`, {
                status: newStudioStatus,
                reason: actionReason,
            });
            alert(`Studio status updated to ${newStudioStatus}!`);
            setShowStatusModal(false);
            setActionReason('');
            fetchStudios();
            fetchOverview();
        } catch (err) {
            alert(err.message || 'Failed to update studio status');
        }
    };

    // Handle Manual Payment
    const handleRecordManualPayment = async (e) => {
        e.preventDefault();
        try {
            await api.post(`/saas/subscription/manual-payment`, {
                amount: parseFloat(manualPaymentForm.amount) || undefined,
                paymentMethod: manualPaymentForm.paymentMethod,
                reference: manualPaymentForm.reference,
                notes: manualPaymentForm.notes,
            });
            alert('Payment recorded successfully!');
            setShowRecordPaymentModal(false);
            setManualPaymentForm({ amount: '', paymentMethod: 'upi', reference: '', notes: '' });
            fetchStudios();
            fetchOverview();
        } catch (err) {
            alert(err.message || 'Failed to record payment');
        }
    };

    // Handle Payment Verification (Approve / Reject)
    const handleVerifyPayment = async (paymentId, approved, rejectionReason = '') => {
        try {
            await api.post(`/saas/payments/${paymentId}/verify`, {
                approved,
                rejectionReason,
            });
            alert(approved ? 'Payment verified and subscription renewed!' : 'Payment rejected.');
            fetchOverview();
            fetchStudios();
        } catch (err) {
            alert(err.message || 'Payment action failed');
        }
    };

    // Handle Save Plan
    const handleSavePlan = async (e) => {
        e.preventDefault();
        const featuresArray = planForm.featuresText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);

        const payload = {
            ...planForm,
            price: Number(planForm.price),
            maxStaff: Number(planForm.maxStaff),
            maxProjects: Number(planForm.maxProjects),
            maxStorageLinks: Number(planForm.maxStorageLinks),
            sortOrder: Number(planForm.sortOrder),
            trialDays: Number(planForm.trialDays),
            features: featuresArray,
        };

        try {
            if (editingPlan) {
                await api.put(`/saas/plans/${editingPlan.id}`, payload);
            } else {
                await api.post('/saas/plans', payload);
            }
            setShowPlanModal(false);
            setEditingPlan(null);
            fetchPlans();
        } catch (err) {
            alert(err.message || 'Failed to save plan');
        }
    };

    // Handle Archive Plan
    const handleArchivePlan = async (planId) => {
        try {
            await api.patch(`/saas/plans/${planId}/archive`, {});
            fetchPlans();
        } catch (err) {
            alert(err.message || 'Failed to update plan status');
        }
    };

    // Handle Save Settings
    const handleSaveSettings = async (e) => {
        e.preventDefault();
        if (settings?.supportEmail) {
            const emailErr = validateEmail(settings.supportEmail, { fieldName: 'Support email' });
            if (emailErr) {
                setSettingsErrors({ supportEmail: emailErr });
                return;
            }
        }
        setSettingsErrors({});
        try {
            setSettingsSaving(true);
            setSettingsSaved(false);
            await api.put('/saas/platform-settings', settings);
            setSettingsSaved(true);
            setTimeout(() => setSettingsSaved(false), 3000);
        } catch (err) {
            alert(err.message || 'Failed to update platform settings');
        } finally {
            setSettingsSaving(false);
        }
    };

    // Handle Super Admin Manual Studio Creation
    const handleCreateStudio = async (e) => {
        e.preventDefault();
        const errors = {};
        const studioEmailErr = validateEmail(createStudioForm.studioEmail, { required: true, fieldName: 'Studio email' });
        if (studioEmailErr) errors.studioEmail = studioEmailErr;

        if (createStudioForm.studioPhone) {
            const phoneErr = validatePhone(createStudioForm.studioPhone, { fieldName: 'Studio phone' });
            if (phoneErr) errors.studioPhone = phoneErr;
        }

        const ownerEmailErr = validateEmail(createStudioForm.ownerEmail, { required: true, fieldName: 'Owner email' });
        if (ownerEmailErr) errors.ownerEmail = ownerEmailErr;

        if (Object.keys(errors).length > 0) {
            setCreateStudioErrors(errors);
            return;
        }
        setCreateStudioErrors({});

        try {
            await api.post('/saas/studios', {
                ...createStudioForm,
                customPrice: createStudioForm.customPrice ? parseFloat(createStudioForm.customPrice) : undefined,
                complimentaryDays: Number(createStudioForm.complimentaryDays),
            });
            alert('Studio workspace provisioned successfully!');
            setShowCreateStudioModal(false);
            fetchStudios();
            fetchOverview();
        } catch (err) {
            alert(err.message || 'Failed to create studio');
        }
    };

    const metrics = overviewData?.metrics;
    const pendingPayments = overviewData?.pendingPayments || [];

    return (
        <div className="space-y-6 max-w-7xl mx-auto font-sans">
            {/* Top Brand Banner */}
            <div className="glass-panel p-6 rounded-3xl border border-purple-500/20 bg-gradient-to-r from-purple-900/20 via-indigo-900/10 to-slate-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-xl shadow-purple-600/30">
                        <Crown className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl font-black text-white tracking-tight">SaaS Platform Command Center</h1>
                            <Badge variant="indigo" size="sm">Super Admin</Badge>
                        </div>
                        <p className="text-xs text-purple-300 mt-0.5">
                            Centrally manage tenant studios, configurable subscription plans, payments ledger, and audit history.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => {
                            setShowCreateStudioModal(true);
                            if (plans.length === 0) fetchPlans();
                        }}
                        className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Provision Studio</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            fetchOverview();
                            if (activeTab === 'studios') fetchStudios();
                            if (activeTab === 'plans') fetchPlans();
                            if (activeTab === 'settings') fetchSettings();
                        }}
                        className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
                        title="Refresh Data"
                    >
                        <RefreshCw className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2 overflow-x-auto">
                {[
                    { id: 'overview', label: 'Dashboard & Metrics', icon: Sliders },
                    { id: 'studios', label: `Studio Tenants (${studiosTotal || metrics?.totalStudios || 0})`, icon: Building },
                    { id: 'plans', label: 'Subscription Plans', icon: DollarSign },
                    { id: 'payments', label: `Payments & Ledger ${pendingPayments.length > 0 ? `(${pendingPayments.length} Pending)` : ''}`, icon: Receipt },
                    { id: 'settings', label: 'Platform Settings', icon: Sliders },
                ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                isActive
                                    ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-purple-700 dark:hover:text-purple-300 hover:bg-purple-50 dark:hover:bg-slate-900'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* ==================================================== */}
            {/* TAB 1: OVERVIEW & ANALYTICS                          */}
            {/* ==================================================== */}
            {activeTab === 'overview' && (
                <div className="space-y-6">
                    {/* Primary KPI Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="glass-card p-5 rounded-2xl border border-slate-800">
                            <div className="flex items-center justify-between text-slate-400">
                                <span className="text-[11px] uppercase font-semibold">Total Studio Tenants</span>
                                <Building className="w-4 h-4 text-purple-400" />
                            </div>
                            <p className="text-3xl font-extrabold text-white mt-2">{metrics?.totalStudios || 0}</p>
                            <p className="text-[10px] text-slate-500 mt-1">Multi-tenant isolated databases</p>
                        </div>

                        <div className="glass-card p-5 rounded-2xl border border-slate-800">
                            <div className="flex items-center justify-between text-slate-400">
                                <span className="text-[11px] uppercase font-semibold">Active Subscriptions</span>
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            </div>
                            <p className="text-3xl font-extrabold text-emerald-400 mt-2">{metrics?.activeStudios || 0}</p>
                            <p className="text-[10px] text-emerald-400/80 mt-1">Currently licensed & active</p>
                        </div>

                        <div className="glass-card p-5 rounded-2xl border border-slate-800">
                            <div className="flex items-center justify-between text-slate-400">
                                <span className="text-[11px] uppercase font-semibold">Verified SaaS Revenue</span>
                                <DollarSign className="w-4 h-4 text-indigo-400" />
                            </div>
                            <p className="text-3xl font-extrabold text-indigo-400 mt-2">
                                ₹{Number(metrics?.totalRevenue || 0).toLocaleString('en-IN')}
                            </p>
                            <p className="text-[10px] text-slate-500 mt-1">Recorded successful payments</p>
                        </div>

                        <div className="glass-card p-5 rounded-2xl border border-slate-800">
                            <div className="flex items-center justify-between text-slate-400">
                                <span className="text-[11px] uppercase font-semibold">Pending Verifications</span>
                                <Clock className="w-4 h-4 text-amber-400" />
                            </div>
                            <p className="text-3xl font-extrabold text-amber-400 mt-2">{metrics?.pendingPaymentsCount || 0}</p>
                            <p className="text-[10px] text-amber-300/80 mt-1">Bank transfer / UPI approvals</p>
                        </div>

                        <div className="glass-card p-5 rounded-2xl border border-slate-800">
                            <div className="flex items-center justify-between text-slate-400">
                                <span className="text-[11px] uppercase font-semibold">Registered Staff</span>
                                <Users className="w-4 h-4 text-sky-400" />
                            </div>
                            <p className="text-3xl font-extrabold text-sky-400 mt-2">{metrics?.totalUsers || 0}</p>
                            <p className="text-[10px] text-slate-500 mt-1">Total photographers & managers</p>
                        </div>
                    </div>

                    {/* Expiration Forecast Row */}
                    <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-amber-400" />
                                <h3 className="text-sm font-bold text-white">Upcoming Subscription Expiration Forecast</h3>
                            </div>
                            <span className="text-xs text-slate-400">Automated renewal notices active</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-semibold text-rose-300">Expiring in 7 Days</span>
                                    <p className="text-2xl font-black text-rose-200 mt-1">{metrics?.expiring?.in7Days || 0}</p>
                                </div>
                                <Badge variant="danger" size="sm">Urgent</Badge>
                            </div>

                            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-semibold text-amber-300">Expiring in 15 Days</span>
                                    <p className="text-2xl font-black text-amber-200 mt-1">{metrics?.expiring?.in15Days || 0}</p>
                                </div>
                                <Badge variant="warning" size="sm">Pending</Badge>
                            </div>

                            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-semibold text-indigo-300">Expiring in 30 Days</span>
                                    <p className="text-2xl font-black text-indigo-200 mt-1">{metrics?.expiring?.in30Days || 0}</p>
                                </div>
                                <Badge variant="indigo" size="sm">Notice Sent</Badge>
                            </div>
                        </div>
                    </div>

                    {/* Pending Payment Verification Queue */}
                    {pendingPayments.length > 0 && (
                        <div className="glass-panel p-6 rounded-3xl border border-amber-500/30 bg-amber-500/5 space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Clock className="w-5 h-5 text-amber-400" />
                                    <h3 className="text-base font-bold text-white">Manual Payments Pending Super Admin Verification</h3>
                                </div>
                                <Badge variant="warning" size="sm">{pendingPayments.length} Action Needed</Badge>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase text-[10px]">
                                        <tr>
                                            <th className="px-4 py-3">Studio Name</th>
                                            <th className="px-4 py-3">Plan</th>
                                            <th className="px-4 py-3">Amount</th>
                                            <th className="px-4 py-3">Method & Reference</th>
                                            <th className="px-4 py-3">Date Submitted</th>
                                            <th className="px-4 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                                        {pendingPayments.map((p) => (
                                            <tr key={p.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-900/40 transition-colors">
                                                <td className="px-4 py-3.5 font-bold text-white">{p.studio?.name}</td>
                                                <td className="px-4 py-3.5 text-purple-300 font-semibold">{p.subscription?.plan?.name}</td>
                                                <td className="px-4 py-3.5 font-bold text-emerald-400">
                                                    ₹{Number(p.amount).toLocaleString('en-IN')}
                                                </td>
                                                <td className="px-4 py-3.5 font-mono text-indigo-300">
                                                    {p.paymentMethod.toUpperCase()} — {p.providerReference || 'N/A'}
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-400">
                                                    {safeFormatDate(p.paymentDate, 'dd MMM yyyy')}
                                                </td>
                                                <td className="px-4 py-3.5 text-right space-x-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleVerifyPayment(p.id, true)}
                                                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-xs cursor-pointer shadow-md shadow-emerald-600/30"
                                                    >
                                                        Approve & Renew
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const reason = prompt('Please enter the rejection reason:');
                                                            if (reason) handleVerifyPayment(p.id, false, reason);
                                                        }}
                                                        className="px-3 py-1 bg-rose-600/30 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 rounded-lg font-bold text-xs cursor-pointer"
                                                    >
                                                        Reject
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Recent Events Audit Feed */}
                    <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
                        <div className="flex items-center gap-2">
                            <History className="w-4 h-4 text-purple-400" />
                            <h3 className="text-sm font-bold text-white">Recent Platform Subscription Audit Log</h3>
                        </div>

                        <div className="divide-y divide-slate-800/80 text-xs">
                            {overviewData?.recentEvents?.map((evt) => (
                                <div key={evt.id} className="py-3 flex items-start justify-between gap-4">
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-white">{evt.studio?.name || 'Studio'}</span>
                                            <Badge variant="indigo" size="sm">{evt.eventType}</Badge>
                                        </div>
                                        <p className="text-slate-300 text-xs">{evt.reason}</p>
                                    </div>
                                    <span className="text-[10px] text-slate-500 whitespace-nowrap">
                                        {safeFormatDate(evt.createdAt, 'dd MMM yyyy, hh:mm a')}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* ==================================================== */}
            {/* TAB 2: STUDIOS & SUBSCRIPTIONS                       */}
            {/* ==================================================== */}
            {activeTab === 'studios' && (
                <div className="space-y-4">
                    {/* Search & Filter Header */}
                    <div className="glass-panel p-4 rounded-2xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div className="relative w-full sm:w-80">
                            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                            <input
                                type="text"
                                placeholder="Search studio by name, slug, email..."
                                value={studioSearch}
                                onChange={(e) => setStudioSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && fetchStudios()}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <select
                                value={studioStatusFilter}
                                onChange={(e) => setStudioStatusFilter(e.target.value)}
                                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            >
                                <option value="all">All Statuses</option>
                                <option value="active">Active</option>
                                <option value="trial">Trial</option>
                                <option value="suspended">Suspended</option>
                            </select>

                            <button
                                type="button"
                                onClick={fetchStudios}
                                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                            >
                                Search
                            </button>
                        </div>
                    </div>

                    {/* Studios Table */}
                    <div className="glass-panel rounded-3xl border border-slate-800 overflow-hidden shadow-2xl">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase text-[10px]">
                                    <tr>
                                        <th className="w-8 px-2 py-3.5 text-center"></th>
                                        <th className="px-4 py-3.5">Studio Tenant</th>
                                        <th className="px-4 py-3.5">Contact / Location</th>
                                        <th className="px-4 py-3.5">Usage Metrics</th>
                                        <th className="px-4 py-3.5">Subscription Plan</th>
                                        <th className="px-4 py-3.5">Expiration / Term</th>
                                        <th className="px-4 py-3.5">Status</th>
                                        <th className="px-4 py-3.5 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/80 text-slate-200">
                                    {studios.map((s) => {
                                        const sub = s.subscriptions[0];
                                        const isExpanded = expandedStudioRows.has(s.id);
                                        return (
                                            <React.Fragment key={s.id}>
                                                <tr
                                                    onClick={() => toggleStudioRow(s.id)}
                                                    className={`transition-colors cursor-pointer group ${
                                                        isExpanded ? 'bg-purple-50/90 dark:bg-purple-950/20' : 'hover:bg-purple-50/60 dark:hover:bg-slate-900/40'
                                                    }`}
                                                >
                                                    <td className="px-2 py-4 text-center">
                                                        <button
                                                            type="button"
                                                            aria-label="Expand studio tenant details"
                                                            className="p-1 rounded text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                                        >
                                                            {isExpanded ? (
                                                                <ChevronDown className="w-4 h-4 text-indigo-400" />
                                                            ) : (
                                                                <ChevronRight className="w-4 h-4" />
                                                            )}
                                                        </button>
                                                    </td>
                                                <td className="px-4 py-4">
                                                    <div className="font-bold text-slate-900 dark:text-white text-sm">{s.name}</div>
                                                    <div className="font-mono text-indigo-400 text-[11px]">{s.slug}</div>
                                                </td>

                                                <td className="px-4 py-4 text-slate-300">
                                                    <div>{s.email}</div>
                                                    <div className="text-slate-500 text-[11px]">{s.city || 'Bengaluru'} • {s.phone || 'No phone'}</div>
                                                </td>

                                                <td className="px-4 py-4 text-slate-300 text-[11px]">
                                                    <span className="font-semibold text-white">{s._count?.clients || 0}</span> Clients •{' '}
                                                    <span className="font-semibold text-white">{s._count?.projects || 0}</span> Shoots •{' '}
                                                    <span className="font-semibold text-white">{s._count?.studioUsers || 0}</span> Staff
                                                </td>

                                                <td className="px-4 py-4">
                                                    <div className="font-bold text-purple-300">{sub?.plan?.name || 'Pro Studio'}</div>
                                                    <div className="text-slate-400 text-[11px]">
                                                        ₹{Number(sub?.priceSnapshot || sub?.plan?.price || 0).toLocaleString('en-IN')}/{sub?.billingInterval || 'yearly'}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-4">
                                                    {sub?.endsAt ? (
                                                        <div>
                                                            <span className="font-medium text-slate-200">
                                                                {safeFormatDate(sub.endsAt, 'dd MMM yyyy')}
                                                            </span>
                                                            <div className="text-[10px] text-slate-500">
                                                                {sub.status === 'active' ? 'Renews automatically' : sub.status}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-slate-500">Indefinite / Trial</span>
                                                    )}
                                                </td>

                                                <td className="px-4 py-4">
                                                    <Badge
                                                        variant={
                                                            s.status === 'active' ? 'success' : s.status === 'trial' ? 'warning' : 'danger'
                                                        }
                                                        size="sm"
                                                    >
                                                        {s.status}
                                                    </Badge>
                                                </td>

                                                <td className="px-4 py-4 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenStudioDetail(s.id)}
                                                            className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-600/20 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white transition-all text-xs font-semibold cursor-pointer border border-indigo-200 dark:border-indigo-500/30"
                                                            title="View details, usage and audit logs"
                                                        >
                                                            Inspect
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedStudio(s);
                                                                setNewPlanId(sub?.planId || '');
                                                                setShowChangePlanModal(true);
                                                                if (plans.length === 0) fetchPlans();
                                                            }}
                                                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-purple-600 hover:text-white dark:hover:bg-slate-700 dark:hover:text-white transition-all text-xs font-semibold cursor-pointer border border-slate-200 dark:border-slate-700"
                                                        >
                                                            Plan
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedStudio(s);
                                                                setNewEndsAt(sub?.endsAt ? sub.endsAt.split('T')[0] : '');
                                                                setShowExtendModal(true);
                                                            }}
                                                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-purple-600 hover:text-white dark:hover:bg-slate-700 dark:hover:text-white transition-all text-xs font-semibold cursor-pointer border border-slate-200 dark:border-slate-700"
                                                        >
                                                            Extend
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedStudio(s);
                                                                setNewStudioStatus(s.status === 'active' ? 'suspended' : 'active');
                                                                setShowStatusModal(true);
                                                            }}
                                                            className={`px-2.5 py-1.5 rounded-lg transition-all text-xs font-semibold cursor-pointer ${
                                                                s.status === 'active'
                                                                    ? 'bg-rose-500/10 text-rose-300 hover:bg-rose-600 hover:text-white'
                                                                    : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-600 hover:text-white'
                                                            }`}
                                                        >
                                                            {s.status === 'active' ? 'Suspend' : 'Activate'}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            {isExpanded && (
                                                <tr className="drawer-row bg-slate-50/95 dark:bg-slate-950/70 border-b border-slate-200 dark:border-indigo-500/20">
                                                    <td colSpan={8} className="px-6 py-4">
                                                        <div className="space-y-3 text-xs">
                                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                                <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1 shadow-sm">
                                                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Tenant Contact & Settings</span>
                                                                    <p className="text-white font-semibold">Slug: <span className="font-mono text-indigo-400">{s.slug}</span></p>
                                                                    <p className="text-slate-300">Email: {s.email}</p>
                                                                    <p className="text-slate-400">Phone: {s.phone || 'None'}</p>
                                                                    <p className="text-slate-400">Location: {s.city || 'Bengaluru'} ({s.timezone || 'Asia/Kolkata'})</p>
                                                                </div>
                                                                <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1 shadow-sm">
                                                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Usage Quotas</span>
                                                                    <p className="text-slate-300">Staff Members: <strong className="text-white">{s._count?.studioUsers || 0}</strong></p>
                                                                    <p className="text-slate-300">Shoot Projects: <strong className="text-white">{s._count?.projects || 0}</strong></p>
                                                                    <p className="text-slate-300">Client Profiles: <strong className="text-white">{s._count?.clients || 0}</strong></p>
                                                                </div>
                                                                <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-sm">
                                                                    <div>
                                                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Subscription Lifecycle</span>
                                                                        <p className="text-purple-300 font-bold">{sub?.plan?.name || 'Pro Studio'}</p>
                                                                        <p className="text-slate-400 text-[11px]">Term: {sub?.billingInterval || 'yearly'}</p>
                                                                        <p className="text-slate-400 text-[11px]">Next Renewal: {sub?.endsAt ? safeFormatDate(sub.endsAt, 'dd MMM yyyy') : 'Indefinite'}</p>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenStudioDetail(s.id)}
                                                                        className="mt-2 w-full py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold text-xs text-center cursor-pointer"
                                                                    >
                                                                        Open Full 360° Tenant Inspector →
                                                                    </button>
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
                </div>
            )}

            {/* ==================================================== */}
            {/* TAB 3: SUBSCRIPTION PLANS MANAGEMENT                 */}
            {/* ==================================================== */}
            {activeTab === 'plans' && (
                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-lg font-bold text-white">Configurable Subscription Plans</h2>
                            <p className="text-xs text-slate-400">
                                Create and edit tier limits, prices, and features. Prices are dynamically rendered on the public pricing page.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setEditingPlan(null);
                                setPlanForm({
                                    name: '',
                                    slug: '',
                                    description: '',
                                    price: 5000,
                                    currency: 'INR',
                                    billingInterval: 'yearly',
                                    trialDays: 14,
                                    maxStaff: 999,
                                    maxProjects: 9999,
                                    maxStorageLinks: 9999,
                                    features: ['Full Shoot Workflow', 'Email Reminders', 'Client Galleries'],
                                    featuresText: 'Full Shoot Workflow\nEmail Reminders\nClient Galleries',
                                    sortOrder: plans.length + 1,
                                    isActive: true,
                                });
                                setShowPlanModal(true);
                            }}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Create New Plan</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {plans
                            .filter((p) => !p.isArchived && p.isActive)
                            .map((p) => {
                                let feats = [];
                                try {
                                    feats = p.featuresJson ? JSON.parse(p.featuresJson) : [];
                                } catch {
                                    feats = [];
                                }

                                return (
                                    <div
                                        key={p.id}
                                        className={`glass-panel p-6 rounded-3xl border flex flex-col justify-between ${
                                            p.isArchived ? 'border-slate-800 opacity-60' : 'border-purple-500/30 bg-purple-500/5'
                                        }`}
                                    >
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h3 className="text-lg font-bold text-white">{p.name}</h3>
                                                    <span className="font-mono text-indigo-400 text-[11px]">{p.slug}</span>
                                                </div>
                                                <Badge variant={p.isActive ? 'success' : 'default'} size="sm">
                                                    {p.isArchived ? 'Archived' : p.isActive ? 'Active' : 'Inactive'}
                                                </Badge>
                                            </div>

                                            <p className="text-xs text-slate-400 min-h-[36px]">{p.description}</p>

                                            <div className="flex items-baseline gap-1">
                                                <span className="text-3xl font-extrabold text-white">
                                                    ₹{Number(p.price).toLocaleString('en-IN')}
                                                </span>
                                                <span className="text-xs text-slate-400 font-medium">/{p.billingInterval}</span>
                                            </div>

                                            <div className="pt-3 border-t border-slate-800 space-y-1.5 text-xs text-slate-300">
                                                <div>
                                                    • Max Staff: <strong>{p.maxStaff >= 999 ? 'Unlimited' : p.maxStaff}</strong>
                                                </div>
                                                <div>
                                                    • Max Shoots: <strong>{p.maxProjects >= 9999 ? 'Unlimited' : p.maxProjects}</strong>
                                                </div>
                                                <div>
                                                    • Max Storage Links: <strong>{p.maxStorageLinks >= 9999 ? 'Unlimited' : p.maxStorageLinks}</strong>
                                                </div>
                                                <div>
                                                    • Free Trial: <strong>{p.trialDays} Days</strong>
                                                </div>
                                                <div>
                                                    • Subscribers: <strong>{p._count?.subscriptions || 0} Studios</strong>
                                                </div>
                                            </div>

                                            <div className="pt-3 border-t border-slate-800 space-y-1 text-xs text-slate-400">
                                                <p className="font-semibold text-slate-300 text-[11px]">Included Features:</p>
                                                {feats.map((f, i) => (
                                                    <div key={i} className="flex items-center gap-1.5">
                                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                                        <span>{f}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="pt-6 border-t border-slate-800 mt-6 flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingPlan(p);
                                                    setPlanForm({
                                                        name: p.name,
                                                        slug: p.slug,
                                                        description: p.description || '',
                                                        price: Number(p.price),
                                                        currency: p.currency,
                                                        billingInterval: p.billingInterval,
                                                        trialDays: p.trialDays,
                                                        maxStaff: p.maxStaff,
                                                        maxProjects: p.maxProjects,
                                                        maxStorageLinks: p.maxStorageLinks,
                                                        features: feats,
                                                        featuresText: feats.join('\n'),
                                                        sortOrder: p.sortOrder,
                                                        isActive: p.isActive,
                                                    });
                                                    setShowPlanModal(true);
                                                }}
                                                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                                            >
                                                Edit Plan
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleArchivePlan(p.id)}
                                                className="px-3.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white text-xs font-semibold cursor-pointer"
                                            >
                                                {p.isArchived ? 'Unarchive' : 'Archive'}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                    </div>
                </div>
            )}

            {/* ==================================================== */}
            {/* TAB 4: PAYMENTS & SUBSCRIPTION INVOICES              */}
            {/* ==================================================== */}
            {activeTab === 'payments' && (
                <div className="space-y-4">
                    <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-white">Subscription Payment Records & Ledger</h2>
                                <p className="text-xs text-slate-400">
                                    Track, verify, and reconcile subscription income across all studio accounts.
                                </p>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase text-[10px]">
                                    <tr>
                                        <th className="px-4 py-3">Payment Reference</th>
                                        <th className="px-4 py-3">Studio</th>
                                        <th className="px-4 py-3">Amount</th>
                                        <th className="px-4 py-3">Payment Method</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3 text-right">Verification</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/80 text-slate-200">
                                    {pendingPayments.map((p) => (
                                        <tr key={p.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-900/40 transition-colors">
                                            <td className="px-4 py-3.5 font-mono text-indigo-400">{p.providerReference || p.id}</td>
                                            <td className="px-4 py-3.5 font-bold text-white">{p.studio?.name}</td>
                                            <td className="px-4 py-3.5 font-bold text-emerald-400">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                                            <td className="px-4 py-3.5 uppercase">{p.paymentMethod}</td>
                                            <td className="px-4 py-3.5">
                                                <Badge variant={p.status === 'verified' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'} size="sm">
                                                    {p.status}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3.5 text-slate-400">{safeFormatDate(p.paymentDate, 'dd MMM yyyy')}</td>
                                            <td className="px-4 py-3.5 text-right space-x-2">
                                                {p.status === 'pending' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleVerifyPayment(p.id, true)}
                                                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-xs cursor-pointer"
                                                        >
                                                            Approve
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const reason = prompt('Rejection reason:');
                                                                if (reason) handleVerifyPayment(p.id, false, reason);
                                                            }}
                                                            className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold text-xs cursor-pointer"
                                                        >
                                                            Reject
                                                        </button>
                                                    </>
                                                )}
                                                {p.status === 'verified' && (
                                                    <span className="text-emerald-400 text-xs font-semibold">✓ Verified</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ==================================================== */}
            {/* TAB 5: PLATFORM SETTINGS                             */}
            {/* ==================================================== */}
            {activeTab === 'settings' && (
                <div className="max-w-3xl space-y-6">
                    {settingsSaved && (
                        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Platform settings updated successfully!</span>
                        </div>
                    )}

                    <form onSubmit={handleSaveSettings} className="glass-panel p-8 rounded-3xl border border-slate-800 space-y-6">
                        <div className="pb-4 border-b border-slate-800">
                            <h2 className="text-lg font-bold text-white">Central SaaS Platform Configuration</h2>
                            <p className="text-xs text-slate-400">
                                Controls public registration, trial durations, grace periods, and payment instructions.
                            </p>
                        </div>

                        {settings && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                                    <div>
                                        <p className="font-semibold text-sm text-white">Public Studio Self-Registration</p>
                                        <p className="text-xs text-slate-400">
                                            Allow photography studios to sign up independently through the pricing page.
                                        </p>
                                    </div>
                                    <input
                                        type="checkbox"
                                        checked={Boolean(settings.publicRegistrationEnabled)}
                                        onChange={(e) => setSettings({ ...settings, publicRegistrationEnabled: e.target.checked })}
                                        className="w-5 h-5 rounded text-indigo-600 bg-slate-950 border-slate-700 cursor-pointer"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                                            Default Free Trial Duration (Days)
                                        </label>
                                        <input
                                            type="number"
                                            value={settings.defaultTrialDays || 14}
                                            onChange={(e) => setSettings({ ...settings, defaultTrialDays: parseInt(e.target.value, 10) || 14 })}
                                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                                            Grace Period Days (Before Locking Operations)
                                        </label>
                                        <input
                                            type="number"
                                            value={settings.gracePeriodDays || 7}
                                            onChange={(e) => setSettings({ ...settings, gracePeriodDays: parseInt(e.target.value, 10) || 7 })}
                                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Platform Support Email
                                    </label>
                                    <input
                                        type="email"
                                        value={settings.supportEmail || 'support@photostudio.io'}
                                        onChange={(e) => {
                                            setSettings({ ...settings, supportEmail: e.target.value });
                                            if (settingsErrors.supportEmail) setSettingsErrors((prev) => ({ ...prev, supportEmail: null }));
                                        }}
                                        className={`w-full bg-slate-950 border ${
                                            settingsErrors.supportEmail ? 'border-rose-500' : 'border-slate-800'
                                        } rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500`}
                                    />
                                    {settingsErrors.supportEmail && (
                                        <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{settingsErrors.supportEmail}</p>
                                    )}
                                </div>

                                <div className="space-y-3 pt-4 border-t border-slate-800">
                                    <p className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                                        Manual Payment Instructions (Bank & UPI for Subscribers)
                                    </p>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-300 mb-1">UPI ID</label>
                                            <input
                                                type="text"
                                                value={settings.paymentInstructions?.upiId || ''}
                                                onChange={(e) =>
                                                    setSettings({
                                                        ...settings,
                                                        paymentInstructions: { ...settings.paymentInstructions, upiId: e.target.value },
                                                    })
                                                }
                                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-slate-300 mb-1">Bank Name</label>
                                            <input
                                                type="text"
                                                value={settings.paymentInstructions?.bankName || ''}
                                                onChange={(e) =>
                                                    setSettings({
                                                        ...settings,
                                                        paymentInstructions: { ...settings.paymentInstructions, bankName: e.target.value },
                                                    })
                                                }
                                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-slate-300 mb-1">Account Number</label>
                                            <input
                                                type="text"
                                                value={settings.paymentInstructions?.accountNumber || ''}
                                                onChange={(e) =>
                                                    setSettings({
                                                        ...settings,
                                                        paymentInstructions: { ...settings.paymentInstructions, accountNumber: e.target.value },
                                                    })
                                                }
                                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-slate-300 mb-1">IFSC Code</label>
                                            <input
                                                type="text"
                                                value={settings.paymentInstructions?.ifsc || ''}
                                                onChange={(e) =>
                                                    setSettings({
                                                        ...settings,
                                                        paymentInstructions: { ...settings.paymentInstructions, ifsc: e.target.value },
                                                    })
                                                }
                                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="flex justify-end pt-4">
                            <button
                                type="submit"
                                disabled={settingsSaving}
                                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/30 cursor-pointer disabled:opacity-50"
                            >
                                {settingsSaving ? 'Saving Platform Settings...' : 'Save Platform Settings'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ==================================================== */}
            {/* MODAL: STUDIO DETAILS & AUDIT TIMELINE               */}
            {/* ==================================================== */}
            {showDetailModal && selectedStudio && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="glass-panel w-full max-w-3xl rounded-3xl border border-slate-800 p-6 space-y-6 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                            <div>
                                <h3 className="text-xl font-bold text-white">{selectedStudio.name}</h3>
                                <p className="text-xs text-indigo-400 font-mono">Tenant Slug: {selectedStudio.slug}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className="text-slate-400 hover:text-white text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer"
                            >
                                Close
                            </button>
                        </div>

                        {/* Owner & Contact details */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-1">
                                <span className="font-semibold text-slate-400 uppercase text-[10px]">Studio Owner</span>
                                <p className="font-bold text-white text-sm">
                                    {selectedStudio.studioUsers?.[0]?.user?.name || 'Owner'}
                                </p>
                                <p className="text-slate-300">{selectedStudio.studioUsers?.[0]?.user?.email}</p>
                            </div>

                            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-1">
                                <span className="font-semibold text-slate-400 uppercase text-[10px]">Location & Timezone</span>
                                <p className="font-bold text-white">{selectedStudio.city || 'Bengaluru'} (India)</p>
                                <p className="text-slate-400">{selectedStudio.timezone}</p>
                            </div>
                        </div>

                        {/* Audit Timeline */}
                        <div className="space-y-3">
                            <h4 className="text-sm font-bold text-white">Subscription & Administrative Audit History</h4>
                            <div className="divide-y divide-slate-800 text-xs">
                                {selectedStudio.subscriptions?.[0]?.events?.map((evt) => (
                                    <div key={evt.id} className="py-2.5 flex items-start justify-between">
                                        <div className="space-y-0.5">
                                            <Badge variant="indigo" size="sm">{evt.eventType}</Badge>
                                            <p className="text-slate-300">{evt.reason}</p>
                                        </div>
                                        <span className="text-[10px] text-slate-500">
                                            {safeFormatDate(evt.createdAt, 'dd MMM yyyy, hh:mm a')}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ==================================================== */}
            {/* MODAL: EXTEND SUBSCRIPTION                           */}
            {/* ==================================================== */}
            {showExtendModal && selectedStudio && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <form onSubmit={handleExtendSubscription} className="glass-panel w-full max-w-md rounded-3xl border border-slate-800 p-6 space-y-5">
                        <div className="pb-3 border-b border-slate-800">
                            <h3 className="text-base font-bold text-white">Extend Subscription Date</h3>
                            <p className="text-xs text-slate-400">Studio: {selectedStudio.name}</p>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                New Expiration Date
                            </label>
                            <input
                                required
                                type="date"
                                value={newEndsAt}
                                onChange={(e) => setNewEndsAt(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Or Quick Add Complimentary Days
                            </label>
                            <div className="flex items-center gap-2">
                                {[7, 15, 30, 90].map((days) => (
                                    <button
                                        key={days}
                                        type="button"
                                        onClick={() => {
                                            setComplimentaryDays(days);
                                            const rawEndsAt = selectedStudio?.subscriptions?.[0]?.endsAt;
                                            const base = rawEndsAt && !isNaN(new Date(rawEndsAt).getTime())
                                                ? new Date(rawEndsAt)
                                                : new Date();
                                            const target = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
                                            setNewEndsAt(safeToISOString(target, new Date().toISOString()).split('T')[0]);
                                        }}
                                        className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-bold text-indigo-400 hover:bg-indigo-600 hover:text-white transition-all cursor-pointer"
                                    >
                                        +{days} Days
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Mandatory Reason for Audit Compliance *
                            </label>
                            <textarea
                                required
                                rows={3}
                                placeholder="e.g. Complimentary festive goodwill extension / Customer requested 15 days renewal window"
                                value={actionReason}
                                onChange={(e) => setActionReason(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowExtendModal(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer shadow-lg shadow-indigo-600/30"
                            >
                                Confirm Extension
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ==================================================== */}
            {/* MODAL: CHANGE STUDIO PLAN                            */}
            {/* ==================================================== */}
            {showChangePlanModal && selectedStudio && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <form onSubmit={handleChangePlan} className="glass-panel w-full max-w-md rounded-3xl border border-slate-800 p-6 space-y-5">
                        <div className="pb-3 border-b border-slate-800">
                            <h3 className="text-base font-bold text-white">Change Studio Subscription Plan</h3>
                            <p className="text-xs text-slate-400">Studio: {selectedStudio.name}</p>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Select New Plan</label>
                            <select
                                value={newPlanId}
                                onChange={(e) => setNewPlanId(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                            >
                                {plans.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} — ₹{Number(p.price).toLocaleString('en-IN')}/{p.billingInterval}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="keepPrice"
                                checked={keepAgreedPrice}
                                onChange={(e) => setKeepAgreedPrice(e.target.checked)}
                                className="w-4 h-4 rounded text-indigo-600 bg-slate-950 border-slate-700"
                            />
                            <label htmlFor="keepPrice" className="text-xs text-slate-300 cursor-pointer">
                                Preserve existing agreed pricing snapshot (grandfathered rate)
                            </label>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Mandatory Reason for Audit Compliance *
                            </label>
                            <textarea
                                required
                                rows={3}
                                placeholder="e.g. Studio upgraded to Enterprise package with additional staff quota"
                                value={actionReason}
                                onChange={(e) => setActionReason(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowChangePlanModal(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer shadow-lg shadow-purple-600/30"
                            >
                                Update Plan
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ==================================================== */}
            {/* MODAL: SUSPEND / ACTIVATE STUDIO                     */}
            {/* ==================================================== */}
            {showStatusModal && selectedStudio && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <form onSubmit={handleUpdateStatus} className="glass-panel w-full max-w-md rounded-3xl border border-slate-800 p-6 space-y-5">
                        <div className="pb-3 border-b border-slate-800">
                            <h3 className="text-base font-bold text-white">
                                {newStudioStatus === 'suspended' ? 'Suspend Studio Account' : 'Reactivate Studio Account'}
                            </h3>
                            <p className="text-xs text-slate-400">Studio: {selectedStudio.name}</p>
                        </div>

                        <p className="text-xs text-slate-300">
                            {newStudioStatus === 'suspended'
                                ? 'Suspending this studio will immediately revoke access for all team members. Existing data will be preserved.'
                                : 'Reactivating this studio will restore immediate operations for all authorized crew.'}
                        </p>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Mandatory Reason for Status Change *
                            </label>
                            <textarea
                                required
                                rows={3}
                                placeholder="e.g. Account suspended due to non-payment / Re-activated after payment confirmation"
                                value={actionReason}
                                onChange={(e) => setActionReason(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowStatusModal(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className={`px-5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer ${
                                    newStudioStatus === 'suspended' ? 'bg-rose-600 hover:bg-rose-500' : 'bg-emerald-600 hover:bg-emerald-500'
                                }`}
                            >
                                Confirm {newStudioStatus === 'suspended' ? 'Suspension' : 'Reactivation'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ==================================================== */}
            {/* MODAL: CREATE / EDIT PLAN                            */}
            {/* ==================================================== */}
            {showPlanModal && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <form onSubmit={handleSavePlan} className="glass-panel w-full max-w-xl rounded-3xl border border-slate-800 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="pb-3 border-b border-slate-800">
                            <h3 className="text-base font-bold text-white">
                                {editingPlan ? 'Edit Subscription Plan' : 'Create Subscription Plan'}
                            </h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Plan Name *</label>
                                <input
                                    required
                                    type="text"
                                    value={planForm.name}
                                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Slug *</label>
                                <input
                                    required
                                    type="text"
                                    value={planForm.slug}
                                    onChange={(e) => setPlanForm({ ...planForm, slug: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Description</label>
                            <input
                                type="text"
                                value={planForm.description}
                                onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Price (₹ INR) *</label>
                                <input
                                    required
                                    type="number"
                                    value={planForm.price}
                                    onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Billing Interval</label>
                                <select
                                    value={planForm.billingInterval}
                                    onChange={(e) => setPlanForm({ ...planForm, billingInterval: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                >
                                    <option value="yearly">Yearly</option>
                                    <option value="monthly">Monthly</option>
                                    <option value="custom">Custom</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Trial Days</label>
                                <input
                                    type="number"
                                    value={planForm.trialDays}
                                    onChange={(e) => setPlanForm({ ...planForm, trialDays: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Max Staff Limit</label>
                                <input
                                    type="number"
                                    value={planForm.maxStaff}
                                    onChange={(e) => setPlanForm({ ...planForm, maxStaff: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Max Shoots Limit</label>
                                <input
                                    type="number"
                                    value={planForm.maxProjects}
                                    onChange={(e) => setPlanForm({ ...planForm, maxProjects: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Max Storage Links</label>
                                <input
                                    type="number"
                                    value={planForm.maxStorageLinks}
                                    onChange={(e) => setPlanForm({ ...planForm, maxStorageLinks: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Included Features (One per line)
                            </label>
                            <textarea
                                rows={4}
                                value={planForm.featuresText}
                                onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowPlanModal(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                            >
                                Save Plan
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ==================================================== */}
            {/* MODAL: MANUAL STUDIO ONBOARDING (SUPER ADMIN)        */}
            {/* ==================================================== */}
            {showCreateStudioModal && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <form onSubmit={handleCreateStudio} className="glass-panel w-full max-w-xl rounded-3xl border border-slate-800 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="pb-3 border-b border-slate-800">
                            <h3 className="text-base font-bold text-white">Super Admin — Provision Photography Studio</h3>
                            <p className="text-xs text-slate-400">
                                Create an independent tenant with custom duration, pre-paid status, or bespoke pricing.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Studio Name *</label>
                                <input
                                    required
                                    type="text"
                                    placeholder="e.g. Royal Wedding Frames"
                                    value={createStudioForm.studioName}
                                    onChange={(e) => {
                                        const name = e.target.value;
                                        setCreateStudioForm({
                                            ...createStudioForm,
                                            studioName: name,
                                            studioSlug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
                                        });
                                    }}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Tenant Slug *</label>
                                <input
                                    required
                                    type="text"
                                    value={createStudioForm.studioSlug}
                                    onChange={(e) => setCreateStudioForm({ ...createStudioForm, studioSlug: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-indigo-400 font-mono"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Studio Email *</label>
                                <input
                                    required
                                    type="email"
                                    value={createStudioForm.studioEmail}
                                    onChange={(e) => {
                                        setCreateStudioForm({ ...createStudioForm, studioEmail: e.target.value });
                                        if (createStudioErrors.studioEmail) setCreateStudioErrors((prev) => ({ ...prev, studioEmail: null }));
                                    }}
                                    className={`w-full bg-slate-950 border ${
                                        createStudioErrors.studioEmail ? 'border-rose-500' : 'border-slate-800'
                                    } rounded-xl px-3 py-2 text-xs text-white`}
                                />
                                {createStudioErrors.studioEmail && (
                                    <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{createStudioErrors.studioEmail}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Studio Phone</label>
                                <PhoneInput
                                    value={createStudioForm.studioPhone}
                                    onChange={(val) => {
                                        setCreateStudioForm({ ...createStudioForm, studioPhone: val });
                                        if (createStudioErrors.studioPhone) setCreateStudioErrors((prev) => ({ ...prev, studioPhone: null }));
                                    }}
                                    error={createStudioErrors.studioPhone}
                                    defaultCountry="+91"
                                    placeholder="98888 55555"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">City / Region</label>
                            <input
                                type="text"
                                value={createStudioForm.city}
                                onChange={(e) => setCreateStudioForm({ ...createStudioForm, city: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Owner Name *</label>
                                <input
                                    required
                                    type="text"
                                    value={createStudioForm.ownerName}
                                    onChange={(e) => setCreateStudioForm({ ...createStudioForm, ownerName: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Owner Email *</label>
                                <input
                                    required
                                    type="email"
                                    value={createStudioForm.ownerEmail}
                                    onChange={(e) => {
                                        setCreateStudioForm({ ...createStudioForm, ownerEmail: e.target.value });
                                        if (createStudioErrors.ownerEmail) setCreateStudioErrors((prev) => ({ ...prev, ownerEmail: null }));
                                    }}
                                    className={`w-full bg-slate-950 border ${
                                        createStudioErrors.ownerEmail ? 'border-rose-500' : 'border-slate-800'
                                    } rounded-xl px-3 py-2 text-xs text-white`}
                                />
                                {createStudioErrors.ownerEmail && (
                                    <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{createStudioErrors.ownerEmail}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Plan</label>
                                <select
                                    value={createStudioForm.planId}
                                    onChange={(e) => setCreateStudioForm({ ...createStudioForm, planId: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                >
                                    {plans.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} (₹{Number(p.price).toLocaleString('en-IN')})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Billing Interval</label>
                                <select
                                    value={createStudioForm.billingInterval}
                                    onChange={(e) => setCreateStudioForm({ ...createStudioForm, billingInterval: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                >
                                    <option value="yearly">Yearly (365 Days)</option>
                                    <option value="monthly">Monthly (30 Days)</option>
                                    <option value="custom">Custom Duration</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">
                                    Custom Price Override (Optional)
                                </label>
                                <input
                                    type="number"
                                    placeholder="Leave blank for catalog price"
                                    value={createStudioForm.customPrice}
                                    onChange={(e) => setCreateStudioForm({ ...createStudioForm, customPrice: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">
                                    Complimentary Extension (Days)
                                </label>
                                <input
                                    type="number"
                                    value={createStudioForm.complimentaryDays}
                                    onChange={(e) => setCreateStudioForm({ ...createStudioForm, complimentaryDays: parseInt(e.target.value, 10) || 0 })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                            <input
                                type="checkbox"
                                id="prepaid"
                                checked={createStudioForm.isPrePaid}
                                onChange={(e) => setCreateStudioForm({ ...createStudioForm, isPrePaid: e.target.checked })}
                                className="w-4 h-4 rounded text-indigo-600 bg-slate-950 border-slate-700"
                            />
                            <label htmlFor="prepaid" className="text-xs text-slate-300 cursor-pointer">
                                Mark initial invoice as pre-paid (received via direct bank transfer or cash)
                            </label>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowCreateStudioModal(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-purple-600 text-white cursor-pointer"
                            >
                                Provision Tenant Workspace
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};
