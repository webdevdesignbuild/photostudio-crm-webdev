'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
    useTheme,
    normalizeHex,
    getContrastTextColor,
    getSmartHoverColor,
    isDarkColor,
    isVeryDarkColor,
    hexToRgba,
    getFontPreset,
    resolveFontFamily,
} from '../context/ThemeContext';
import {
    Building,
    Clock,
    CheckCircle2,
    DollarSign,
    Image as ImageIcon,
    Instagram,
    Globe,
    Lock,
    CreditCard,
    Zap,
    AlertCircle,
    Calendar,
    ArrowUpRight,
    QrCode,
    Package,
    SlidersHorizontal,
    Sparkles,
    Palette,
    Sun,
    Moon,
    Laptop,
    RotateCcw,
    Check,
    Eye,
    Save,
    Type,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { PhoneInput } from '../components/common/PhoneInput';
import { validateEmail, validatePhone } from '../utils/validation';
import { safeFormatDate } from '../utils/date';

export const StudioSettings = () => {
    const { activeStudio, activeRole, refreshUser } = useAuth();
    const router = useRouter();
    const { studioTheme, setStudioTheme, applyStudioTheme, resetStudioTheme, themePresets, fontPresets } = useTheme();
    const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'packages' | 'theme' | 'subscription'
    const [savingTheme, setSavingTheme] = useState(false);
    const [themeSuccess, setThemeSuccess] = useState(false);
    const [previewMode, setPreviewMode] = useState('light'); // 'light' | 'dark'
    const [isPreviewButtonHovered, setIsPreviewButtonHovered] = useState(false);

    const [studio, setStudio] = useState(null);
    const [subData, setSubData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [success, setSuccess] = useState(false);

    // Renewal payment submission modal
    const [showPayModal, setShowPayModal] = useState(false);
    const [payForm, setPayForm] = useState({
        amount: '',
        paymentMethod: 'upi',
        reference: '',
        notes: '',
    });
    const [paySubmitting, setPaySubmitting] = useState(false);
    const [paySuccess, setPaySuccess] = useState(false);

    const canEditSettings = ['owner', 'admin', 'manager', 'saas_admin'].includes(activeRole);
    const canManageBilling = ['owner', 'admin', 'saas_admin'].includes(activeRole);

    const [form, setForm] = useState({
        name: '',
        email: '',
        phone: '',
        address: '',
        timezone: 'Asia/Kolkata',
        businessType: 'studio',
        logoUrl: '',
        upiId: '',
        upiPayeeName: '',
        customSettings: {
            tagline: 'Luxury Wedding Cinematography & Editorial Fine Art',
            website: 'https://auralumina.com',
            instagram: '@auralumina_studios',
            enableGst: true,
            gstNumber: '29ABCDE1234F1Z5',
            defaultTaxRate: 18,
            defaultInvoicePrefix: 'INV-2026-',
            emailSenderName: 'Aura Lumina Accounts',
            emailSenderAddress: 'reminders@auralumina.com',
            defaultSelectionDays: 14,
            upiDefaultDescription: 'Photography & Event Payment',
            themePreset: 'amber',
            primaryColor: '#d97706',
            accentColor: '#ea580c',
            themeModePreference: 'light',
            fontFamily: 'poppins',
        },
    });

    const fetchSettings = async () => {
        try {
            setLoading(true);
            const res = await api.get('/saas/settings');
            setStudio(res);
            setForm({
                name: res.name || '',
                email: res.email || '',
                phone: res.phone || '',
                address: res.address || '',
                timezone: res.timezone || 'Asia/Kolkata',
                businessType: res.businessType || res.customSettings?.businessType || 'studio',
                logoUrl: res.logoUrl || res.customSettings?.logoUrl || '',
                upiId: res.upiId || res.customSettings?.upiId || '',
                upiPayeeName: res.upiPayeeName || res.customSettings?.upiPayeeName || res.name || '',
                customSettings: {
                    tagline: res.customSettings?.tagline || 'Luxury Wedding Cinematography & Editorial Fine Art',
                    website: res.customSettings?.website || 'https://auralumina.com',
                    instagram: res.customSettings?.instagram || '@auralumina_studios',
                    enableGst: res.customSettings?.enableGst ?? true,
                    gstNumber: res.gstNumber || res.customSettings?.gstNumber || '29ABCDE1234F1Z5',
                    defaultTaxRate: res.customSettings?.defaultTaxRate ?? 18,
                    defaultInvoicePrefix: res.customSettings?.defaultInvoicePrefix || 'INV-2026-',
                    emailSenderName: res.customSettings?.emailSenderName || 'Aura Lumina Accounts',
                    emailSenderAddress: res.customSettings?.emailSenderAddress || 'reminders@auralumina.com',
                    defaultSelectionDays: res.customSettings?.defaultSelectionDays ?? 14,
                    upiDefaultDescription: res.customSettings?.upiDefaultDescription || 'Photography & Event Payment',
                    themePreset: res.customSettings?.themePreset || 'amber',
                    primaryColor: res.customSettings?.primaryColor || '#d97706',
                    accentColor: res.customSettings?.accentColor || '#ea580c',
                    themeModePreference: res.customSettings?.themeModePreference || 'light',
                    fontFamily: res.customSettings?.fontFamily || 'poppins',
                },
            });

            applyStudioTheme({
                preset: res.customSettings?.themePreset || 'amber',
                primaryColor: res.customSettings?.primaryColor || '#d97706',
                accentColor: res.customSettings?.accentColor || '#ea580c',
                themeModePreference: res.customSettings?.themeModePreference || 'light',
                fontFamily: res.customSettings?.fontFamily || 'poppins',
            });

            // Fetch subscription details if authorized
            if (canManageBilling) {
                try {
                    const sData = await api.get('/saas/subscription/current');
                    setSubData(sData);
                    if (sData?.subscription) {
                        setPayForm((prev) => ({
                            ...prev,
                            amount: String(sData.subscription.priceSnapshot || sData.plan?.price || ''),
                        }));
                    }
                } catch (sErr) {
                    console.error('Subscription load failed:', sErr);
                }
            }
        } catch (err) {
            console.error('Failed to load studio settings:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
    }, [activeStudio]);

    const handleSave = async (e) => {
        e.preventDefault();
        if (!canEditSettings) {
            alert('Only Studio Owners and Admins can update studio settings.');
            return;
        }

        const errors = {};
        if (form.email) {
            const emailErr = validateEmail(form.email, { fieldName: 'Official studio email' });
            if (emailErr) errors.email = emailErr;
        }
        if (form.phone) {
            const phoneErr = validatePhone(form.phone, { fieldName: 'Studio business phone' });
            if (phoneErr) errors.phone = phoneErr;
        }
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }
        setFieldErrors({});
        try {
            setSaving(true);
            setSuccess(false);
            await api.put('/saas/settings', {
                ...form,
                gstNumber: form.customSettings.gstNumber,
                customSettings: {
                    ...form.customSettings,
                    businessType: form.businessType,
                    logoUrl: form.logoUrl,
                    upiId: form.upiId,
                    upiPayeeName: form.upiPayeeName,
                },
            });
            setSuccess(true);
            setTimeout(() => setSuccess(false), 4000);
            await fetchSettings();
            api.clearCache();
            if (refreshUser) await refreshUser();
        } catch (err) {
            alert(err.message || 'Failed to save settings');
        } finally {
            setSaving(false);
        }
    };

    // Color theme change handlers
    const handleSelectPreset = (preset) => {
        if (!canEditSettings) return;
        const newSettings = {
            ...form.customSettings,
            themePreset: preset.id,
            primaryColor: preset.primaryColor,
            accentColor: preset.accentColor,
        };
        setForm((prev) => ({
            ...prev,
            customSettings: newSettings,
        }));
        applyStudioTheme({
            preset: preset.id,
            primaryColor: preset.primaryColor,
            accentColor: preset.accentColor,
            lightBg: preset.lightBg,
            themeModePreference: form.customSettings.themeModePreference,
            fontFamily: form.customSettings.fontFamily || 'poppins',
        });
    };

    const handleSelectFont = (fontPreset) => {
        if (!canEditSettings) return;
        const newSettings = {
            ...form.customSettings,
            fontFamily: fontPreset.id,
        };
        setForm((prev) => ({
            ...prev,
            customSettings: newSettings,
        }));
        applyStudioTheme({
            preset: form.customSettings.themePreset || 'amber',
            primaryColor: form.customSettings.primaryColor || '#d97706',
            accentColor: form.customSettings.accentColor || '#ea580c',
            themeModePreference: form.customSettings.themeModePreference || 'light',
            fontFamily: fontPreset.id,
        });
    };

    const handleResetFont = () => {
        if (!canEditSettings) return;
        const defaultFont = getFontPreset('poppins');
        handleSelectFont(defaultFont);
    };

    const handlePrimaryColorChange = (newColor) => {
        if (!canEditSettings) return;
        const formatted = newColor.startsWith('#') ? newColor : `#${newColor}`;
        const newSettings = {
            ...form.customSettings,
            themePreset: 'custom',
            primaryColor: formatted,
        };
        setForm((prev) => ({
            ...prev,
            customSettings: newSettings,
        }));
        if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(formatted)) {
            applyStudioTheme({
                preset: 'custom',
                primaryColor: normalizeHex(formatted, '#d97706'),
                accentColor: normalizeHex(form.customSettings.accentColor || '#ea580c', '#ea580c'),
                themeModePreference: form.customSettings.themeModePreference,
                fontFamily: form.customSettings.fontFamily || 'poppins',
            });
        }
    };

    const handleAccentColorChange = (newColor) => {
        if (!canEditSettings) return;
        const formatted = newColor.startsWith('#') ? newColor : `#${newColor}`;
        const newSettings = {
            ...form.customSettings,
            themePreset: 'custom',
            accentColor: formatted,
        };
        setForm((prev) => ({
            ...prev,
            customSettings: newSettings,
        }));
        if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(formatted)) {
            applyStudioTheme({
                preset: 'custom',
                primaryColor: normalizeHex(form.customSettings.primaryColor || '#d97706', '#d97706'),
                accentColor: normalizeHex(formatted, '#ea580c'),
                themeModePreference: form.customSettings.themeModePreference,
                fontFamily: form.customSettings.fontFamily || 'poppins',
            });
        }
    };

    const handleResetTheme = () => {
        if (!canEditSettings) return;
        const defaultPreset = themePresets.find((p) => p.id === 'amber') || {
            id: 'amber',
            primaryColor: '#d97706',
            accentColor: '#ea580c',
            lightBg: '#fffbeb',
        };
        const newSettings = {
            ...form.customSettings,
            themePreset: 'amber',
            primaryColor: defaultPreset.primaryColor,
            accentColor: defaultPreset.accentColor,
            themeModePreference: 'light',
            fontFamily: 'poppins',
        };
        setForm((prev) => ({
            ...prev,
            customSettings: newSettings,
        }));
        applyStudioTheme({
            preset: 'amber',
            primaryColor: defaultPreset.primaryColor,
            accentColor: defaultPreset.accentColor,
            lightBg: defaultPreset.lightBg,
            themeModePreference: 'light',
            fontFamily: 'poppins',
        });
    };

    const handleSaveTheme = async (e) => {
        if (e) e.preventDefault();
        if (!canEditSettings) {
            alert('Only Studio Owners, Admins, and Managers can update studio theme colors.');
            return;
        }

        try {
            setSavingTheme(true);
            setThemeSuccess(false);
            await api.put('/saas/settings', form);
            setStudioTheme({
                preset: form.customSettings.themePreset || 'amber',
                primaryColor: form.customSettings.primaryColor || '#d97706',
                accentColor: form.customSettings.accentColor || '#ea580c',
                themeModePreference: form.customSettings.themeModePreference || 'light',
                fontFamily: form.customSettings.fontFamily || 'poppins',
            });
            setThemeSuccess(true);
            setTimeout(() => setThemeSuccess(false), 4000);
            await fetchSettings();
            if (refreshUser) await refreshUser();
        } catch (err) {
            alert(err.message || 'Failed to save theme settings');
        } finally {
            setSavingTheme(false);
        }
    };

    const handlePaymentSubmit = async (e) => {
        e.preventDefault();
        if (!payForm.reference.trim()) {
            alert('Please provide your UPI transaction ID / UTR or bank reference number.');
            return;
        }

        try {
            setPaySubmitting(true);
            await api.post('/saas/subscription/manual-payment', {
                amount: parseFloat(payForm.amount) || undefined,
                paymentMethod: payForm.paymentMethod,
                reference: payForm.reference.trim(),
                notes: payForm.notes,
            });
            setPaySuccess(true);
            setTimeout(() => {
                setPaySuccess(false);
                setShowPayModal(false);
            }, 3000);
            fetchSettings();
        } catch (err) {
            alert(err.message || 'Payment submission failed');
        } finally {
            setPaySubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[50vh]">
                <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
            </div>
        );
    }

    const sub = subData?.subscription;
    const plan = subData?.plan;
    const usage = subData?.usage;
    const paymentInstructions = subData?.paymentInstructions;

    return (
        <div className="space-y-6 max-w-4xl font-sans">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Studio Settings & Subscriptions</h1>
                    <p className="text-sm text-slate-400">
                        Configure business profile, branding, tax/GST preferences, reminders, and cloud plan quotas.
                    </p>
                </div>

                {!canEditSettings && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
                        <Lock className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Read-Only Access</span>
                    </div>
                )}
            </div>

            {/* Top Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        activeTab === 'profile'
                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                            : 'text-slate-400 hover:text-white hover:bg-slate-900'
                    }`}
                >
                    <Building className="w-4 h-4" />
                    <span>Business Profile & Operations</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('packages')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        activeTab === 'packages'
                            ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                            : 'text-slate-400 hover:text-white hover:bg-slate-900'
                    }`}
                >
                    <Package className="w-4 h-4" />
                    <span>Packages & Pricing</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('theme')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        activeTab === 'theme'
                            ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                            : 'text-slate-400 hover:text-white hover:bg-slate-900'
                    }`}
                >
                    <Palette className="w-4 h-4" />
                    <span>Color Themes & Branding</span>
                </button>

                {canManageBilling && (
                    <button
                        type="button"
                        onClick={() => setActiveTab('subscription')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                            activeTab === 'subscription'
                                ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                                : 'text-slate-400 hover:text-white hover:bg-slate-900'
                        }`}
                    >
                        <CreditCard className="w-4 h-4" />
                        <span>SaaS Subscription & Billing</span>
                    </button>
                )}
            </div>

            {/* ==================================================== */}
            {/* TAB 1: BUSINESS PROFILE & OPERATIONS                 */}
            {/* ==================================================== */}
            {activeTab === 'profile' && (
                <div className="space-y-6">
                    {success && (
                        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Studio settings and preferences updated successfully.</span>
                        </div>
                    )}

                    <form onSubmit={handleSave} className="space-y-6">
                        {/* Section 1: Business Profile */}
                        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                                <div className="flex items-center gap-2">
                                    <Building className="w-5 h-5 text-indigo-400" />
                                    <h3 className="text-base font-bold text-white">Business Profile & Branding</h3>
                                </div>
                                <Badge variant="indigo" size="sm">
                                    Tenant: {studio?.slug}
                                </Badge>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Business Account Mode
                                    </label>
                                    <select
                                        disabled={!canEditSettings}
                                        value={form.businessType}
                                        onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    >
                                        <option value="studio">Photography Studio (Full Operations)</option>
                                        <option value="freelancer">Freelancer (Simplified Dashboard & Expense Mode)</option>
                                    </select>
                                    <p className="text-[10px] text-slate-500 mt-1">
                                        Freelancer mode optimizes your dashboard & sidebar for independent shoots and expense tracking.
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Business Logo URL or Upload (For Statements & PDFs)
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            disabled={!canEditSettings}
                                            placeholder="https://... or upload image"
                                            value={form.logoUrl}
                                            onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                                            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                        />
                                        {canEditSettings && (
                                            <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer shrink-0">
                                                Upload
                                                <input
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                                    className="hidden"
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (!file) return;
                                                        if (file.size > 200 * 1024) {
                                                            alert('Logo file must be under 200 KB');
                                                            return;
                                                        }
                                                        const reader = new FileReader();
                                                        reader.onload = () => {
                                                            setForm((prev) => ({ ...prev, logoUrl: String(reader.result || '') }));
                                                        };
                                                        reader.readAsDataURL(file);
                                                    }}
                                                />
                                            </label>
                                        )}
                                    </div>
                                    {form.logoUrl && (
                                        <div className="mt-2 flex items-center gap-2">
                                            <img src={form.logoUrl} alt="Logo preview" className="h-8 w-auto rounded border border-slate-700 bg-white p-0.5 object-contain" />
                                            {canEditSettings && (
                                                <button
                                                    type="button"
                                                    onClick={() => setForm({ ...form, logoUrl: '' })}
                                                    className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                                                >
                                                    Remove
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        {form.businessType === 'freelancer' ? 'Photographer / Business Name *' : 'Studio Business Name *'}
                                    </label>
                                    <input
                                        required
                                        disabled={!canEditSettings}
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">Tagline / Subtitle</label>
                                    <input
                                        disabled={!canEditSettings}
                                        value={form.customSettings.tagline}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                customSettings: { ...form.customSettings, tagline: e.target.value },
                                            })
                                        }
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Official Studio Email</label>
                                    <input
                                        type="email"
                                        disabled={!canEditSettings}
                                        value={form.email}
                                        onChange={(e) => {
                                            setForm({ ...form, email: e.target.value });
                                            if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: null }));
                                        }}
                                        className={`w-full bg-slate-950 border ${
                                            fieldErrors.email ? 'border-rose-500' : 'border-slate-800'
                                        } rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60`}
                                        placeholder="studio@example.com"
                                    />
                                    {fieldErrors.email && (
                                        <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">
                                            {fieldErrors.email}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Official Business Phone</label>
                                    <PhoneInput
                                        disabled={!canEditSettings}
                                        value={form.phone}
                                        onChange={(val) => {
                                            setForm({ ...form, phone: val });
                                            if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: null }));
                                        }}
                                        error={fieldErrors.phone}
                                        defaultCountry="+91"
                                        placeholder="98888 55555"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Physical Studio Address</label>
                                <input
                                    disabled={!canEditSettings}
                                    value={form.address}
                                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">Website URL</label>
                                    <div className="relative">
                                        <Globe className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                                        <input
                                            disabled={!canEditSettings}
                                            value={form.customSettings.website}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    customSettings: { ...form.customSettings, website: e.target.value },
                                                })
                                            }
                                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">Instagram Handle</label>
                                    <div className="relative">
                                        <Instagram className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                                        <input
                                            disabled={!canEditSettings}
                                            value={form.customSettings.instagram}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    customSettings: { ...form.customSettings, instagram: e.target.value },
                                                })
                                            }
                                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Timezone */}
                        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                                <Clock className="w-5 h-5 text-sky-400" />
                                <h3 className="text-base font-bold text-white">Timezone & Regional Locale</h3>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-300 mb-1">Operational Timezone</label>
                                <select
                                    disabled={!canEditSettings}
                                    value={form.timezone}
                                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                >
                                    <option value="Asia/Kolkata">Asia/Kolkata (IST — UTC+5:30)</option>
                                    <option value="America/New_York">America/New_York (EST — UTC-5:00)</option>
                                    <option value="America/Los_Angeles">America/Los_Angeles (PST — UTC-8:00)</option>
                                    <option value="Europe/London">Europe/London (GMT / BST — UTC+0:00)</option>
                                    <option value="Asia/Dubai">Asia/Dubai (GST — UTC+4:00)</option>
                                    <option value="Asia/Singapore">Asia/Singapore (SGT — UTC+8:00)</option>
                                </select>
                            </div>
                        </div>

                        {/* Section 3: Tax, Invoicing & GST */}
                        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                                <DollarSign className="w-5 h-5 text-emerald-400" />
                                <h3 className="text-base font-bold text-white">Invoicing & Tax / GST Configuration</h3>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">GSTIN / Tax ID</label>
                                    <input
                                        disabled={!canEditSettings}
                                        value={form.customSettings.gstNumber}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                customSettings: { ...form.customSettings, gstNumber: e.target.value },
                                            })
                                        }
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">Default Tax Rate (%)</label>
                                    <input
                                        type="number"
                                        disabled={!canEditSettings}
                                        value={form.customSettings.defaultTaxRate}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                customSettings: {
                                                    ...form.customSettings,
                                                    defaultTaxRate: parseFloat(e.target.value) || 0,
                                                },
                                            })
                                        }
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">Invoice Prefix</label>
                                    <input
                                        disabled={!canEditSettings}
                                        value={form.customSettings.defaultInvoicePrefix}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                customSettings: { ...form.customSettings, defaultInvoicePrefix: e.target.value },
                                            })
                                        }
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Section 3B: UPI Payment QR Configuration */}
                        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                                <QrCode className="w-5 h-5 text-indigo-400" />
                                <h3 className="text-base font-bold text-white">UPI Payment & QR Code Configuration</h3>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        UPI ID (VPA)
                                    </label>
                                    <input
                                        disabled={!canEditSettings}
                                        placeholder="e.g. photographer@okaxis"
                                        value={form.upiId}
                                        onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Business / Payee Name
                                    </label>
                                    <input
                                        disabled={!canEditSettings}
                                        placeholder="e.g. Rahul Photography"
                                        value={form.upiPayeeName}
                                        onChange={(e) => setForm({ ...form, upiPayeeName: e.target.value })}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Default Payment Description
                                    </label>
                                    <input
                                        disabled={!canEditSettings}
                                        placeholder="e.g. Wedding Shoot Payment"
                                        value={form.customSettings.upiDefaultDescription || ''}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                customSettings: {
                                                    ...form.customSettings,
                                                    upiDefaultDescription: e.target.value,
                                                },
                                            })
                                        }
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>
                            </div>
                        </div>

                        {canEditSettings && (
                            <div className="flex justify-end pt-2">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-6 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 cursor-pointer shadow-lg shadow-indigo-600/30"
                                >
                                    {saving ? 'Saving Changes...' : 'Save Studio Settings'}
                                </button>
                            </div>
                        )}
                    </form>
                </div>
            )}

            {/* ==================================================== */}
            {/* TAB: PACKAGES & PRICING CATALOG                    */}
            {/* ==================================================== */}
            {activeTab === 'packages' && (
                <div className="space-y-6">
                    <div className="glass-panel p-6 rounded-3xl border border-emerald-500/20 bg-gradient-to-r from-emerald-950/20 via-indigo-950/20 to-slate-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <Package className="w-5 h-5 text-emerald-400" />
                                <h2 className="text-xl font-bold text-white">Client Packages & Pricing Catalog</h2>
                            </div>
                            <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                                Complete indicative photography catalog featuring 20 categories (Wedding, Pre-Wedding, Haldi, Corporate, Portraits, etc.) and 18 additional service add-ons (Drone, Reels, Layflat Albums, Extra Crew). All packages are fully isolated to <strong className="text-white">{activeStudio?.name || 'this studio'}</strong> and customizable per client.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => router.push('/packages')}
                            className="px-5 py-3 rounded-2xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-all cursor-pointer whitespace-nowrap"
                        >
                            <span>Open Packages Manager</span>
                            <ArrowUpRight className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                    <Package className="w-4 h-4 text-indigo-400" />
                                    20 Photography Categories
                                </h3>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                    75+ Tiers
                                </span>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                Wedding, Pre-Wedding, Engagement, Birthday, Maternity, Newborn (Safety First), Baby & Kids, Haldi, Mehendi, Baby Shower, Naming Ceremony, Housewarming, Anniversary, Corporate, Personal Portrait, Fashion & Model, Product, Family, Couple, and Graduation.
                            </p>
                            <button
                                type="button"
                                onClick={() => router.push('/packages')}
                                className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                            >
                                Edit Package Tiers & Rates →
                            </button>
                        </div>

                        <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                    <SlidersHorizontal className="w-4 h-4 text-purple-400" />
                                    18 Additional Service Add-Ons
                                </h3>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                    A La Carte
                                </span>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                Extra Photographer (₹5,000/day), Extra Videographer (₹6,000/day), Drone Photography (₹8,000/session), Instagram Reels (₹1,500/reel), 20 & 40-page Layflat Albums, Wedding Teasers, Same-Day delivery, and Custom Quotes for Styling & Travel.
                            </p>
                            <button
                                type="button"
                                onClick={() => router.push('/packages')}
                                className="text-xs text-purple-400 hover:text-purple-300 font-semibold flex items-center gap-1 cursor-pointer"
                            >
                                Manage Add-On Rates & Options →
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ==================================================== */}
            {/* TAB: COLOR THEMES & BRAND CUSTOMIZATION             */}
            {/* ==================================================== */}
            {activeTab === 'theme' && (
                <div className="space-y-6">
                    {/* Brand Banner */}
                    <div className="glass-panel p-6 rounded-3xl border border-purple-500/20 bg-gradient-to-r from-purple-950/20 via-indigo-950/20 to-slate-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <Palette className="w-5 h-5 text-purple-400" />
                                <h2 className="text-xl font-bold text-white">Studio Color Themes & Brand Customization</h2>
                                <Badge variant="indigo" size="sm">Brand Identity</Badge>
                            </div>
                            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                                Personalize your photography studio’s visual identity across client quotes, booking portals, invoices, and your studio CRM workspace. Select from signature photography palettes or customize bespoke brand hex colors.
                            </p>
                        </div>
                        {/* Section 3B: UPI Payment QR Configuration */}
                        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                                <QrCode className="w-5 h-5 text-indigo-400" />
                                <h3 className="text-base font-bold text-white">UPI Payment & QR Code Configuration</h3>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        UPI ID (VPA)
                                    </label>
                                    <input
                                        disabled={!canEditSettings}
                                        placeholder="e.g. photographer@okaxis"
                                        value={form.upiId}
                                        onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Business / Payee Name
                                    </label>
                                    <input
                                        disabled={!canEditSettings}
                                        placeholder="e.g. Rahul Photography"
                                        value={form.upiPayeeName}
                                        onChange={(e) => setForm({ ...form, upiPayeeName: e.target.value })}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Default Payment Description
                                    </label>
                                    <input
                                        disabled={!canEditSettings}
                                        placeholder="e.g. Wedding Shoot Payment"
                                        value={form.customSettings.upiDefaultDescription || ''}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                customSettings: {
                                                    ...form.customSettings,
                                                    upiDefaultDescription: e.target.value,
                                                },
                                            })
                                        }
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>
                            </div>
                        </div>

                        {canEditSettings && (
                            <button
                                type="button"
                                onClick={handleSaveTheme}
                                disabled={savingTheme}
                                className="px-5 py-3 rounded-2xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                            >
                                <Check className="w-4 h-4" />
                                <span>{savingTheme ? 'Saving Theme...' : 'Save Theme Preferences'}</span>
                            </button>
                        )}
                    </div>

                    {themeSuccess && (
                        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Studio brand color theme and customization preferences saved successfully!</span>
                        </div>
                    )}

                    {/* Section 1: Curated Theme Presets */}
                    <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                            <div>
                                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-amber-400" />
                                    Curated Photography Color Themes
                                </h3>
                                <p className="text-xs text-slate-400">
                                    1-click aesthetic presets crafted for luxury weddings, fine art cinema, portraits, and commercial studios.
                                </p>
                            </div>
                            <span className="text-xs font-semibold text-slate-400">
                                Active: <strong className="text-indigo-400">{themePresets.find((p) => p.id === (form.customSettings.themePreset || 'amber'))?.name || form.customSettings.themePreset || 'Golden Hour'}</strong>
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                            {themePresets.map((preset) => {
                                const isSelected = form.customSettings.themePreset === preset.id;
                                return (
                                    <div
                                        key={preset.id}
                                        onClick={() => handleSelectPreset(preset)}
                                        className={`p-4 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between group ${
                                            isSelected
                                                ? 'bg-slate-900/90 border-indigo-500 ring-2 ring-indigo-500/50 shadow-xl shadow-indigo-600/20'
                                                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/40'
                                        }`}
                                    >
                                        <div className="space-y-3">
                                            {/* Top bar: gradient swatch & active badge */}
                                            <div className="flex items-center justify-between">
                                                <div
                                                    className="h-7 w-16 rounded-lg shadow-sm"
                                                    style={{
                                                        background: `linear-gradient(135deg, ${preset.primaryColor}, ${preset.accentColor})`,
                                                    }}
                                                />
                                                {isSelected ? (
                                                    <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                                        <Check className="w-3 h-3" />
                                                        Active
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-medium text-slate-500 group-hover:text-slate-400">
                                                        {preset.category}
                                                    </span>
                                                )}
                                            </div>

                                            <div>
                                                <h4 className="text-xs font-bold text-white group-hover:text-indigo-300 transition-colors">
                                                    {preset.name}
                                                </h4>
                                                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                                                    {preset.tagline}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Color Swatch Dots */}
                                        <div className="pt-3 mt-3 border-t border-slate-800/80 flex items-center justify-between">
                                            <div className="flex items-center gap-1.5">
                                                <span
                                                    className="w-4 h-4 rounded-full border border-white/20 shadow-sm"
                                                    style={{ backgroundColor: preset.primaryColor }}
                                                    title={`Primary: ${preset.primaryColor}`}
                                                />
                                                <span
                                                    className="w-4 h-4 rounded-full border border-white/20 shadow-sm"
                                                    style={{ backgroundColor: preset.accentColor }}
                                                    title={`Accent: ${preset.accentColor}`}
                                                />
                                            </div>
                                            <span className="text-[10px] font-mono text-slate-400">
                                                {preset.primaryColor}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Section 2: Customize Brand Palette (Color Pickers & Hex Codes) */}
                    <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                            <div>
                                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                    <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
                                    Customize Brand Palette (Hex Codes & Pickers)
                                </h3>
                                <p className="text-xs text-slate-400">
                                    Input your studio’s exact hex values or use the interactive color picker to craft a bespoke theme.
                                </p>
                            </div>
                            {/* Section 3B: UPI Payment QR Configuration */}
                        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                                <QrCode className="w-5 h-5 text-indigo-400" />
                                <h3 className="text-base font-bold text-white">UPI Payment & QR Code Configuration</h3>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        UPI ID (VPA)
                                    </label>
                                    <input
                                        disabled={!canEditSettings}
                                        placeholder="e.g. photographer@okaxis"
                                        value={form.upiId}
                                        onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Business / Payee Name
                                    </label>
                                    <input
                                        disabled={!canEditSettings}
                                        placeholder="e.g. Rahul Photography"
                                        value={form.upiPayeeName}
                                        onChange={(e) => setForm({ ...form, upiPayeeName: e.target.value })}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Default Payment Description
                                    </label>
                                    <input
                                        disabled={!canEditSettings}
                                        placeholder="e.g. Wedding Shoot Payment"
                                        value={form.customSettings.upiDefaultDescription || ''}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                customSettings: {
                                                    ...form.customSettings,
                                                    upiDefaultDescription: e.target.value,
                                                },
                                            })
                                        }
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                                    />
                                </div>
                            </div>
                        </div>

                        {canEditSettings && (
                                <button
                                    type="button"
                                    onClick={handleResetTheme}
                                    className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 cursor-pointer hover:underline"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Reset to Default (Golden Hour)</span>
                                </button>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Primary Color Control */}
                            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-slate-200">Primary Brand Color</label>
                                    <span className="text-[11px] text-slate-400">Buttons, Active Tabs, Highlights</span>
                                </div>

                                <div className="flex items-center gap-3">
                                    {/* Native color picker inside custom swatch button */}
                                    <label
                                        className="w-12 h-10 rounded-xl border-2 border-slate-700/80 shadow-md cursor-pointer relative overflow-hidden shrink-0 flex items-center justify-center transition-transform hover:scale-105"
                                        style={{
                                            backgroundColor: normalizeHex(form.customSettings.primaryColor, '#d97706'),
                                            borderColor: isVeryDarkColor(normalizeHex(form.customSettings.primaryColor, '#d97706'))
                                                ? 'rgba(255, 255, 255, 0.35)'
                                                : 'rgba(255, 255, 255, 0.15)',
                                        }}
                                    >
                                        <input
                                            type="color"
                                            disabled={!canEditSettings}
                                            value={normalizeHex(form.customSettings.primaryColor, '#d97706')}
                                            onChange={(e) => handlePrimaryColorChange(e.target.value)}
                                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                                        />
                                    </label>
                                    <input
                                        type="text"
                                        disabled={!canEditSettings}
                                        value={form.customSettings.primaryColor || '#d97706'}
                                        onChange={(e) => handlePrimaryColorChange(e.target.value)}
                                        placeholder="#D97706"
                                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-indigo-500 uppercase"
                                    />
                                </div>

                                {/* Quick Suggestions Chips */}
                                <div className="pt-2 border-t border-slate-800/60 flex items-center gap-2 flex-wrap">
                                    <span className="text-[10px] text-slate-500">Quick swatches:</span>
                                    {['#000000', '#4F46E5', '#059669', '#E11D48', '#9333EA', '#D97706', '#0284C7', '#334155', '#DC2626'].map((hex) => (
                                        <button
                                            key={hex}
                                            type="button"
                                            disabled={!canEditSettings}
                                            onClick={() => handlePrimaryColorChange(hex)}
                                            className="w-5 h-5 rounded-full border border-white/25 transition-transform hover:scale-125 cursor-pointer disabled:opacity-50"
                                            style={{ backgroundColor: hex }}
                                            title={hex === '#000000' ? 'Pitch Black (#000000)' : hex}
                                        />
                                    ))}
                                </div>
                            </div>

                            {/* Accent Color Control */}
                            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-slate-200">Secondary / Accent Color</label>
                                    <span className="text-[11px] text-slate-400">Gradients, Badges, Secondary Accents</span>
                                </div>

                                <div className="flex items-center gap-3">
                                    <label
                                        className="w-12 h-10 rounded-xl border-2 border-slate-700/80 shadow-md cursor-pointer relative overflow-hidden shrink-0 flex items-center justify-center transition-transform hover:scale-105"
                                        style={{
                                            backgroundColor: normalizeHex(form.customSettings.accentColor, '#ea580c'),
                                            borderColor: isVeryDarkColor(normalizeHex(form.customSettings.accentColor, '#ea580c'))
                                                ? 'rgba(255, 255, 255, 0.35)'
                                                : 'rgba(255, 255, 255, 0.15)',
                                        }}
                                    >
                                        <input
                                            type="color"
                                            disabled={!canEditSettings}
                                            value={normalizeHex(form.customSettings.accentColor, '#ea580c')}
                                            onChange={(e) => handleAccentColorChange(e.target.value)}
                                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                                        />
                                    </label>
                                    <input
                                        type="text"
                                        disabled={!canEditSettings}
                                        value={form.customSettings.accentColor || '#ea580c'}
                                        onChange={(e) => handleAccentColorChange(e.target.value)}
                                        placeholder="#EA580C"
                                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-indigo-500 uppercase"
                                    />
                                </div>

                                {/* Quick Suggestions Chips */}
                                <div className="pt-2 border-t border-slate-800/60 flex items-center gap-2 flex-wrap">
                                    <span className="text-[10px] text-slate-500">Quick swatches:</span>
                                    {['#7C3AED', '#0D9488', '#F59E0B', '#EC4899', '#EA580C', '#2563EB', '#64748B', '#F43F5E'].map((hex) => (
                                        <button
                                            key={hex}
                                            type="button"
                                            disabled={!canEditSettings}
                                            onClick={() => handleAccentColorChange(hex)}
                                            className="w-5 h-5 rounded-full border border-white/20 transition-transform hover:scale-125 cursor-pointer disabled:opacity-50"
                                            style={{ backgroundColor: hex }}
                                            title={hex}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Default Theme Mode Preference */}
                        <div className="pt-3 border-t border-slate-800/80 space-y-2">
                            <label className="text-xs font-bold text-slate-200">Default Studio Theme Mode</label>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {[
                                    { id: 'light', label: 'Light Mode (Default)', desc: 'Clean, high contrast & editorial paper feel', icon: Sun },
                                    { id: 'dark', label: 'Dark Mode', desc: 'Cinematic, rich midnight & OLED contrast', icon: Moon },
                                    { id: 'auto', label: 'Follow System / User', desc: 'Adapts to each crew member’s OS preference', icon: Laptop },
                                ].map((modeOption) => {
                                    const Icon = modeOption.icon;
                                    const isSelected = (form.customSettings.themeModePreference || 'light') === modeOption.id;
                                    return (
                                        <div
                                            key={modeOption.id}
                                            onClick={() => {
                                                if (!canEditSettings) return;
                                                setForm((prev) => ({
                                                    ...prev,
                                                    customSettings: {
                                                        ...prev.customSettings,
                                                        themeModePreference: modeOption.id,
                                                    },
                                                }));
                                            }}
                                            className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                                                isSelected
                                                    ? 'bg-indigo-600/10 border-indigo-500 ring-1 ring-indigo-500/50'
                                                    : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
                                            }`}
                                        >
                                            <Icon className={`w-4 h-4 mt-0.5 ${isSelected ? 'text-indigo-400' : 'text-slate-400'}`} />
                                            <div>
                                                <h5 className="text-xs font-bold text-white">{modeOption.label}</h5>
                                                <p className="text-[10px] text-slate-400 mt-0.5">{modeOption.desc}</p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Section 2B: Studio Font Family & Typography */}
                    <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                            <div>
                                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                    <Type className="w-4 h-4 text-purple-400" />
                                    Studio Font Family (Typography)
                                </h3>
                                <p className="text-xs text-slate-400">
                                    Choose a font family that applies across the entire website, sidebar, modals, and printed invoices. Click any font to preview instantly.
                                </p>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="text-xs font-semibold text-slate-400">
                                    Active:{' '}
                                    <strong className="text-indigo-400">
                                        {getFontPreset(form.customSettings.fontFamily).name}
                                    </strong>
                                </span>
                                {canEditSettings && (form.customSettings.fontFamily || 'poppins') !== 'poppins' && (
                                    <button
                                        type="button"
                                        onClick={handleResetFont}
                                        className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer hover:underline"
                                    >
                                        <RotateCcw className="w-3 h-3" />
                                        <span>Reset Font</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {fontPresets.map((font) => {
                                const isSelected = (form.customSettings.fontFamily || 'poppins') === font.id;
                                return (
                                    <div
                                        key={font.id}
                                        role="button"
                                        tabIndex={0}
                                        aria-pressed={isSelected}
                                        onClick={() => handleSelectFont(font)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleSelectFont(font);
                                            }
                                        }}
                                        style={{ fontFamily: font.fontFamily }}
                                        className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between group ${
                                            isSelected
                                                ? 'bg-slate-900/90 border-indigo-500 ring-2 ring-indigo-500/50 shadow-xl shadow-indigo-600/20'
                                                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/40'
                                        }`}
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <span
                                                    className="text-2xl font-bold leading-none text-white"
                                                    style={{ fontFamily: font.fontFamily }}
                                                >
                                                    Aa
                                                </span>
                                                {isSelected ? (
                                                    <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-sans">
                                                        <Check className="w-3 h-3" />
                                                        Active
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800/80 text-slate-400 border border-slate-700/60">
                                                        {font.category}
                                                    </span>
                                                )}
                                            </div>

                                            <div>
                                                <h4 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors">
                                                    {font.name}
                                                </h4>
                                                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                                                    {font.tagline}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="pt-3 mt-3 border-t border-slate-800/80 space-y-1">
                                            <p className="text-xs font-semibold text-slate-200 truncate">
                                                {font.sampleText}
                                            </p>
                                            <p className="text-[10px] text-slate-500">
                                                Best for: {font.recommendedFor}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Section 3: Live Interactive Studio UI Preview */}
                    <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                            <div className="flex items-center gap-2">
                                <Eye className="w-4 h-4 text-emerald-400" />
                                <div>
                                    <h3 className="text-sm font-bold text-white">Live Studio UI Preview</h3>
                                    <p className="text-xs text-slate-400">
                                        See how your selected colors and <strong className="text-slate-200">{getFontPreset(form.customSettings.fontFamily).name}</strong> typography harmonize across studio buttons, banners, badges, and project cards.
                                    </p>
                                </div>
                            </div>

                            {/* Preview Mode Switcher (Light vs Dark Preview) */}
                            <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => setPreviewMode('light')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                        previewMode === 'light'
                                            ? 'bg-white text-slate-950 shadow-sm'
                                            : 'text-slate-400 hover:text-white'
                                    }`}
                                >
                                    <Sun className="w-3.5 h-3.5" />
                                    <span>Light Card Preview</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPreviewMode('dark')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                        previewMode === 'dark'
                                            ? 'bg-indigo-600 text-white shadow-sm'
                                            : 'text-slate-400 hover:text-white'
                                    }`}
                                >
                                    <Moon className="w-3.5 h-3.5" />
                                    <span>Dark Card Preview</span>
                                </button>
                            </div>
                        </div>

                        {/* Simulated Live Preview Box */}
                        {(() => {
                            const normPrimary = normalizeHex(form.customSettings.primaryColor, '#d97706');
                            const normAccent = normalizeHex(form.customSettings.accentColor, '#ea580c');
                            const isVeryDarkPrimary = isVeryDarkColor(normPrimary);
                            const primaryContrast = getContrastTextColor(normPrimary);
                            const primaryHoverColor = getSmartHoverColor(normPrimary);
                            const isVeryDarkAccent = isVeryDarkColor(normAccent);

                            return (
                                <div
                                    style={{ fontFamily: resolveFontFamily(form.customSettings.fontFamily) }}
                                    className={`p-6 rounded-2xl border transition-all ${
                                        previewMode === 'light'
                                            ? 'bg-slate-50 border-slate-200 text-slate-900'
                                            : 'bg-slate-950 border-slate-800 text-white'
                                    }`}
                                >
                                    {/* Mock Studio Header */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                                        <div className="flex items-center gap-3">
                                            <div
                                                className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shadow-md transition-all preview-contrast-btn"
                                                style={{
                                                    background: `linear-gradient(135deg, ${normPrimary}, ${normAccent})`,
                                                    color: primaryContrast,
                                                    border: isVeryDarkPrimary ? '1px solid rgba(255, 255, 255, 0.25)' : 'none',
                                                }}
                                            >
                                                <span style={{ color: primaryContrast }}>{form.name ? form.name.charAt(0).toUpperCase() : 'P'}</span>
                                            </div>
                                            <div>
                                                <h4
                                                    className={`text-base font-bold tracking-tight ${
                                                        previewMode === 'light' ? 'text-slate-900' : 'text-white'
                                                    }`}
                                                >
                                                    {form.name || 'Aura Lumina Photography'}
                                                </h4>
                                                <p
                                                    className={`text-xs ${
                                                        previewMode === 'light' ? 'text-slate-500' : 'text-slate-400'
                                                    }`}
                                                >
                                                    {form.customSettings.tagline || 'Luxury Wedding Cinematography & Editorial Fine Art'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {/* Sample Outline Button */}
                                            <button
                                                type="button"
                                                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                                                    previewMode === 'light'
                                                        ? 'border-slate-300 text-slate-700 bg-white hover:bg-slate-100'
                                                        : 'border-slate-800 text-slate-300 bg-slate-900 hover:bg-slate-800'
                                                }`}
                                            >
                                                Download Invoice
                                            </button>
                                            {/* Sample Primary Action Button with Dynamic Studio Color */}
                                            <button
                                                type="button"
                                                onMouseEnter={() => setIsPreviewButtonHovered(true)}
                                                onMouseLeave={() => setIsPreviewButtonHovered(false)}
                                                style={{
                                                    backgroundColor: isPreviewButtonHovered ? primaryHoverColor : normPrimary,
                                                    color: primaryContrast,
                                                    border: isVeryDarkPrimary
                                                        ? `1px solid ${isPreviewButtonHovered ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.22)'}`
                                                        : '1px solid transparent',
                                                    boxShadow: isVeryDarkPrimary
                                                        ? '0 4px 14px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.12)'
                                                        : `0 4px 14px ${hexToRgba(normPrimary, 0.35)}`,
                                                }}
                                                className="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer preview-contrast-btn"
                                            >
                                                <span style={{ color: primaryContrast }}>+ Create Shoot Project</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Mock CRM Navigation & Sample Card */}
                                    <div className="pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {/* Mock Nav Sidebar Column */}
                                        <div className="space-y-1.5">
                                            <div
                                                style={{
                                                    backgroundColor: normPrimary,
                                                    color: primaryContrast,
                                                    border: isVeryDarkPrimary ? '1px solid rgba(255, 255, 255, 0.2)' : '1px solid transparent',
                                                    boxShadow: isVeryDarkPrimary ? '0 2px 8px rgba(0, 0, 0, 0.3)' : `0 2px 8px ${hexToRgba(normPrimary, 0.2)}`,
                                                }}
                                                className="px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-all preview-contrast-btn"
                                            >
                                                <span style={{ color: primaryContrast }}>Projects & Shoots</span>
                                                <span
                                                    className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold"
                                                    style={{
                                                        backgroundColor: isVeryDarkPrimary ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.25)',
                                                        color: primaryContrast,
                                                    }}
                                                >
                                                    14 Active
                                                </span>
                                            </div>
                                            <div
                                                className={`px-3 py-2 rounded-xl text-xs font-medium ${
                                                    previewMode === 'light'
                                                        ? 'text-slate-600 hover:bg-slate-200/50'
                                                        : 'text-slate-400 hover:bg-slate-900'
                                                }`}
                                            >
                                                Photo Delivery Galleries
                                            </div>
                                            <div
                                                className={`px-3 py-2 rounded-xl text-xs font-medium ${
                                                    previewMode === 'light'
                                                        ? 'text-slate-600 hover:bg-slate-200/50'
                                                        : 'text-slate-400 hover:bg-slate-900'
                                                }`}
                                            >
                                                Client Packages & Quotes
                                            </div>
                                        </div>

                                        {/* Mock Project Card (2 columns) */}
                                        <div
                                            className={`md:col-span-2 p-4 rounded-xl border ${
                                                previewMode === 'light'
                                                    ? 'bg-white border-slate-200 shadow-sm'
                                                    : 'bg-slate-900 border-slate-800'
                                            } space-y-3`}
                                        >
                                            <div className="flex items-center justify-between">
                                                <span
                                                    style={{
                                                        backgroundColor: hexToRgba(normPrimary, isVeryDarkPrimary ? (previewMode === 'dark' ? 0.3 : 0.08) : 0.15),
                                                        color: isVeryDarkPrimary
                                                            ? (previewMode === 'dark' ? '#f1f5f9' : '#0f172a')
                                                            : normPrimary,
                                                        borderColor: isVeryDarkPrimary
                                                            ? (previewMode === 'dark' ? 'rgba(255, 255, 255, 0.25)' : 'rgba(15, 23, 42, 0.2)')
                                                            : hexToRgba(normPrimary, 0.35),
                                                    }}
                                                    className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider"
                                                >
                                                    Confirmed Wedding
                                                </span>
                                                <span
                                                    style={{
                                                        color: isVeryDarkAccent && previewMode === 'dark' ? '#f8fafc' : normAccent,
                                                    }}
                                                    className="text-xs font-extrabold font-mono"
                                                >
                                                    ₹2,50,000
                                                </span>
                                            </div>

                                            <div>
                                                <h5
                                                    className={`text-sm font-bold ${
                                                        previewMode === 'light' ? 'text-slate-900' : 'text-white'
                                                    }`}
                                                >
                                                    Royal Heritage Wedding — Kabir & Ananya
                                                </h5>
                                                <p
                                                    className={`text-xs mt-0.5 ${
                                                        previewMode === 'light' ? 'text-slate-500' : 'text-slate-400'
                                                    }`}
                                                >
                                                    Bangalore Palace • 3 Days • Candid Photo & Cinema Film
                                                </p>
                                            </div>

                                            {/* Progress Bar styled with the studio gradient */}
                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                                                    <span>Shoot Progress</span>
                                                    <span>Selection Stage (65%)</span>
                                                </div>
                                                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full transition-all"
                                                        style={{
                                                            width: '65%',
                                                            background: `linear-gradient(90deg, ${normPrimary}, ${normAccent})`,
                                                            border: isVeryDarkPrimary ? '1px solid rgba(255, 255, 255, 0.2)' : 'none',
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>

                    {/* Bottom Save Bar */}
                    {canEditSettings && (
                        <div className="flex items-center justify-between pt-2">
                            <p className="text-xs text-slate-400">
                                Theme changes are immediately visible in your browser. Click save to persist for your entire studio team.
                            </p>
                            <button
                                type="button"
                                onClick={handleSaveTheme}
                                disabled={savingTheme}
                                className="px-6 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors disabled:opacity-50 cursor-pointer shadow-lg shadow-indigo-600/30 flex items-center gap-2"
                            >
                                <Save className="w-4 h-4" />
                                <span>{savingTheme ? 'Saving Changes...' : 'Save Theme Preferences'}</span>
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* ==================================================== */}
            {/* TAB 3: SAAS SUBSCRIPTION & BILLING                   */}
            {/* ==================================================== */}
            {activeTab === 'subscription' && (
                <div className="space-y-6">
                    {/* Status Card */}
                    <div className="glass-panel p-6 rounded-3xl border border-purple-500/20 bg-gradient-to-r from-purple-900/10 via-indigo-900/10 to-slate-900/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                        <div className="space-y-2">
                            <div className="flex items-center gap-2.5">
                                <h2 className="text-xl font-bold text-white">{plan?.name || 'Pro Studio Plan'}</h2>
                                <Badge
                                    variant={
                                        subData?.effectiveStatus === 'active'
                                            ? 'success'
                                            : subData?.effectiveStatus === 'trialing'
                                            ? 'indigo'
                                            : subData?.effectiveStatus === 'past_due'
                                            ? 'warning'
                                            : 'danger'
                                    }
                                    size="sm"
                                >
                                    {subData?.effectiveStatus?.toUpperCase()}
                                </Badge>
                            </div>

                            <p className="text-xs text-slate-300">
                                Agreed Annual Rate:{' '}
                                <strong className="text-white text-sm">
                                    ₹{Number(sub?.priceSnapshot || plan?.price || 0).toLocaleString('en-IN')}
                                </strong>{' '}
                                / {sub?.billingInterval || 'yearly'}
                            </p>

                            <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
                                <div className="flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                                    <span>
                                        Renews on:{' '}
                                        <strong className="text-white">
                                            {safeFormatDate(sub?.endsAt, 'dd MMM yyyy', 'N/A')}
                                        </strong>
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-purple-400" />
                                    <span>
                                        {subData?.daysRemaining > 0 ? (
                                            <span className="text-emerald-400 font-semibold">
                                                {subData.daysRemaining} Days Remaining
                                            </span>
                                        ) : (
                                            <span className="text-rose-400 font-semibold">Expired</span>
                                        )}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowPayModal(true)}
                            className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-2 cursor-pointer"
                        >
                            <CreditCard className="w-4 h-4" />
                            <span>Renew Subscription / Pay UPI</span>
                        </button>
                    </div>

                    {/* Resource Quota Meters */}
                    <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                            <h3 className="text-sm font-bold text-white">Tier Entitlements & Resource Capacity</h3>
                            <span className="text-xs text-slate-500">Enforced by backend tenant isolation layer</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                            {/* Staff Meter */}
                            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-slate-400 font-semibold">Team Members</span>
                                    <span className="font-bold text-white">
                                        {usage?.staff?.current || 0} / {usage?.staff?.max >= 999 ? '∞' : usage?.staff?.max}
                                    </span>
                                </div>
                                <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                                    <div
                                        className="bg-indigo-500 h-full rounded-full transition-all"
                                        style={{
                                            width: `${Math.min(
                                                100,
                                                ((usage?.staff?.current || 0) / (usage?.staff?.max || 1)) * 100
                                            )}%`,
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Projects Meter */}
                            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-slate-400 font-semibold">Active Shoots</span>
                                    <span className="font-bold text-white">
                                        {usage?.projects?.current || 0} / {usage?.projects?.max >= 9999 ? '∞' : usage?.projects?.max}
                                    </span>
                                </div>
                                <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                                    <div
                                        className="bg-purple-500 h-full rounded-full transition-all"
                                        style={{
                                            width: `${Math.min(
                                                100,
                                                ((usage?.projects?.current || 0) / (usage?.projects?.max || 1)) * 100
                                            )}%`,
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Storage Links Meter */}
                            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-slate-400 font-semibold">Gallery Links</span>
                                    <span className="font-bold text-white">
                                        {usage?.links?.current || 0} / {usage?.links?.max >= 9999 ? '∞' : usage?.links?.max}
                                    </span>
                                </div>
                                <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                                    <div
                                        className="bg-emerald-500 h-full rounded-full transition-all"
                                        style={{
                                            width: `${Math.min(
                                                100,
                                                ((usage?.links?.current || 0) / (usage?.links?.max || 1)) * 100
                                            )}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Subscription Invoices History */}
                    <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
                        <h3 className="text-sm font-bold text-white">SaaS Subscription Invoices & Receipts</h3>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-900 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                                    <tr>
                                        <th className="px-4 py-2.5">Invoice #</th>
                                        <th className="px-4 py-2.5">Amount</th>
                                        <th className="px-4 py-2.5">Status</th>
                                        <th className="px-4 py-2.5">Issue Date</th>
                                        <th className="px-4 py-2.5">Paid At</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/80 text-slate-200">
                                    {sub?.invoices?.map((inv) => (
                                        <tr key={inv.id}>
                                            <td className="px-4 py-3 font-mono text-indigo-400">{inv.invoiceNumber}</td>
                                            <td className="px-4 py-3 font-bold text-white">
                                                ₹{Number(inv.amount).toLocaleString('en-IN')}
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge variant={inv.status === 'paid' ? 'success' : 'warning'} size="sm">
                                                    {inv.status}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-slate-400">
                                                {safeFormatDate(inv.issueDate, 'dd MMM yyyy')}
                                            </td>
                                            <td className="px-4 py-3 text-slate-400">
                                                {inv.paidAt ? safeFormatDate(inv.paidAt, 'dd MMM yyyy') : 'Pending'}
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
            {/* MODAL: SUBMIT RENEWAL PAYMENT (UPI / BANK)           */}
            {/* ==================================================== */}
            {showPayModal && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <form
                        onSubmit={handlePaymentSubmit}
                        className="glass-panel w-full max-w-lg rounded-3xl border border-slate-800 p-6 space-y-5 max-h-[90vh] overflow-y-auto"
                    >
                        <div className="pb-3 border-b border-slate-800">
                            <h3 className="text-base font-bold text-white">Renew Subscription / Manual Payment</h3>
                            <p className="text-xs text-slate-400">
                                Pay via UPI QR or NEFT/IMPS and enter the reference number below for instant admin verification.
                            </p>
                        </div>

                        {paySuccess && (
                            <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>Payment reference received! Platform admin will verify shortly.</span>
                            </div>
                        )}

                        {/* Payment Instructions Display */}
                        {paymentInstructions && (
                            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 space-y-2 text-xs">
                                <p className="font-bold text-indigo-300 uppercase text-[10px] tracking-wider">
                                    Official Platform Payment Details
                                </p>
                                <div className="grid grid-cols-2 gap-2 text-slate-300">
                                    <div>
                                        <span className="text-slate-500 text-[10px]">UPI VPA:</span>
                                        <p className="font-mono font-bold text-white">{paymentInstructions.upiId}</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-500 text-[10px]">Bank Name:</span>
                                        <p className="font-bold text-white">{paymentInstructions.bankName}</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-500 text-[10px]">Account Number:</span>
                                        <p className="font-mono text-white">{paymentInstructions.accountNumber}</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-500 text-[10px]">IFSC Code:</span>
                                        <p className="font-mono text-white">{paymentInstructions.ifsc}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Renewal Amount (₹ INR) *</label>
                            <input
                                required
                                type="number"
                                value={payForm.amount}
                                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Payment Method</label>
                            <select
                                value={payForm.paymentMethod}
                                onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                            >
                                <option value="upi">UPI (GPay / PhonePe / Paytm / QR)</option>
                                <option value="bank_transfer">Bank Transfer (IMPS / NEFT / RTGS)</option>
                                <option value="cash">Cash / Cheque</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                                Transaction Reference / UTR Number *
                            </label>
                            <input
                                required
                                type="text"
                                placeholder="e.g. UPI-UTR-29384729103 or IMPS-HDFC-991823"
                                value={payForm.reference}
                                onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">Optional Notes</label>
                            <input
                                type="text"
                                placeholder="e.g. Paid via ICICI UPI"
                                value={payForm.notes}
                                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowPayModal(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={paySubmitting}
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                            >
                                {paySubmitting ? 'Submitting...' : 'Submit Payment Proof'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};
