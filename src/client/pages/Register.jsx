'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Camera, Lock, Mail, User, Phone, MapPin, Building, Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { PhoneInput } from '../components/common/PhoneInput';
import { validateEmail, validatePhone } from '../utils/validation';

export const Register = () => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { login } = useAuth();

    const [plans, setPlans] = useState([]);
    const [loadingPlans, setLoadingPlans] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [fieldErrors, setFieldErrors] = useState({});

    const [form, setForm] = useState({
        studioName: '',
        studioSlug: '',
        studioEmail: '',
        studioPhone: '',
        city: 'Bengaluru',
        businessType: 'studio',
        ownerName: '',
        ownerEmail: '',
        password: '',
        confirmPassword: '',
        planId: searchParams.get('planId') || '',
        billingInterval: searchParams.get('interval') || 'yearly',
        agreeTerms: false,
    });

    useEffect(() => {
        const fetchPlans = async () => {
            try {
                setLoadingPlans(true);
                const res = await api.get('/public/plans');
                setPlans(res.plans || []);
                if (!form.planId && res.plans?.length > 0) {
                    setForm((prev) => ({ ...prev, planId: res.plans[1]?.id || res.plans[0]?.id }));
                }
            } catch (err) {
                console.error('Failed to load plans:', err);
            } finally {
                setLoadingPlans(false);
            }
        };
        fetchPlans();
    }, []);

    const handleStudioNameChange = (e) => {
        const name = e.target.value;
        const slug = name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');

        setForm((prev) => ({
            ...prev,
            studioName: name,
            studioSlug: slug,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        const errors = {};
        const studioEmailErr = validateEmail(form.studioEmail, { required: true, fieldName: 'Studio email' });
        if (studioEmailErr) errors.studioEmail = studioEmailErr;

        if (form.studioPhone) {
            const phoneErr = validatePhone(form.studioPhone, { fieldName: 'Studio phone' });
            if (phoneErr) errors.studioPhone = phoneErr;
        }

        const ownerEmailErr = validateEmail(form.ownerEmail, { required: true, fieldName: 'Owner email' });
        if (ownerEmailErr) errors.ownerEmail = ownerEmailErr;

        if (form.password !== form.confirmPassword) {
            errors.confirmPassword = 'Passwords do not match. Please verify.';
        }

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            if (errors.confirmPassword) setError(errors.confirmPassword);
            return;
        }
        setFieldErrors({});

        if (!form.agreeTerms) {
            setError('Please accept the SaaS terms and privacy policy to continue.');
            return;
        }

        try {
            setSubmitting(true);
            const res = await api.post('/auth/register-studio', {
                studioName: form.studioName,
                studioSlug: form.studioSlug,
                studioEmail: form.studioEmail,
                studioPhone: form.studioPhone,
                city: form.city,
                ownerName: form.ownerName,
                ownerEmail: form.ownerEmail,
                password: form.password,
                businessType: form.businessType,
                planId: form.planId,
                billingInterval: form.billingInterval,
            });

            // Auto-login
            await login(form.ownerEmail, form.password);
            router.push('/');
        } catch (err) {
            setError(err.message || 'Registration failed. Please check your information.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 py-12 relative overflow-hidden font-sans">
            <div className="absolute top-5 right-5 z-20">
                <ThemeToggle />
            </div>

            {/* Glowing background orb */}
            <div className="absolute w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[140px] pointer-events-none -top-20 -left-20" />
            <div className="absolute w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[140px] pointer-events-none -bottom-20 -right-20" />

            <div className="w-full max-w-2xl relative z-10 space-y-6">
                {/* Brand header */}
                <div className="text-center space-y-2">
                    <Link href="/pricing" className="inline-flex items-center gap-2 mb-2">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-xl shadow-indigo-600/40">
                            <Camera className="w-5 h-5" />
                        </div>
                        <span className="text-xl font-bold tracking-tight text-white">PhotoStudio OS</span>
                    </Link>
                    <h1 className="text-2xl font-extrabold text-white tracking-tight">
                        Register Your Photography Studio
                    </h1>
                    <p className="text-xs text-slate-400">
                        Start your 14-day free trial. Instant access to client CRM, shoot coordination, and payment reminders.
                    </p>
                </div>

                {error && (
                    <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-300 text-xs flex items-center gap-2">
                        <span className="font-semibold">Error:</span> {error}
                    </div>
                )}

                <div className="glass-panel p-8 rounded-3xl border border-slate-800 shadow-2xl backdrop-blur-2xl">
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Account / Business Type Selector */}
                        <div className="space-y-2">
                            <p className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Account / Business Type</span>
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setForm((prev) => ({ ...prev, businessType: 'freelancer' }))}
                                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                                        form.businessType === 'freelancer'
                                            ? 'bg-indigo-600/15 border-indigo-500 ring-1 ring-indigo-500/50'
                                            : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                                            <Camera className="w-3.5 h-3.5 text-indigo-400" />
                                            Freelancer
                                        </span>
                                        {form.businessType === 'freelancer' && (
                                            <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-400 mt-1">
                                        Simplified workflow for independent photographers, videographers & editors.
                                    </p>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setForm((prev) => ({ ...prev, businessType: 'studio' }))}
                                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                                        form.businessType === 'studio'
                                            ? 'bg-indigo-600/15 border-indigo-500 ring-1 ring-indigo-500/50'
                                            : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                                            <Building className="w-3.5 h-3.5 text-purple-400" />
                                            Photography Studio
                                        </span>
                                        {form.businessType === 'studio' && (
                                            <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-400 mt-1">
                                        Full studio operations with crew roster, gear inventory & B2B sharing.
                                    </p>
                                </button>
                            </div>
                        </div>

                        {/* Section 1: Studio Details */}
                        <div className="space-y-4 pt-2 border-t border-slate-800">
                            <p className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                                <Building className="w-3.5 h-3.5" />
                                <span>{form.businessType === 'freelancer' ? 'Brand / Business Details' : 'Studio Details'}</span>
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        {form.businessType === 'freelancer' ? 'Photographer / Brand Name *' : 'Studio Name *'}
                                    </label>
                                    <input
                                        required
                                        type="text"
                                        placeholder="e.g. Lumina Moments Studio"
                                        value={form.studioName}
                                        onChange={handleStudioNameChange}
                                        className="w-full bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Studio Slug / URL *
                                    </label>
                                    <div className="relative flex items-center">
                                        <input
                                            required
                                            type="text"
                                            placeholder="lumina-moments"
                                            value={form.studioSlug}
                                            onChange={(e) => setForm({ ...form, studioSlug: e.target.value })}
                                            className="w-full bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-indigo-300 font-mono focus:outline-none focus:border-indigo-500"
                                        />
                                    </div>
                                    <p className="text-[10px] text-slate-500 mt-1">Unique tenant identifier</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                        Official Studio Email *
                                    </label>
                                    <input
                                        required
                                        type="email"
                                        placeholder="hello@luminamoments.com"
                                        value={form.studioEmail}
                                        onChange={(e) => {
                                            setForm({ ...form, studioEmail: e.target.value });
                                            if (fieldErrors.studioEmail) setFieldErrors((prev) => ({ ...prev, studioEmail: null }));
                                        }}
                                        className={`w-full bg-slate-900/90 border ${
                                            fieldErrors.studioEmail ? 'border-rose-500' : 'border-slate-800'
                                        } rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500`}
                                    />
                                    {fieldErrors.studioEmail && (
                                        <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{fieldErrors.studioEmail}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                        Studio Phone (Optional)
                                    </label>
                                    <PhoneInput
                                        value={form.studioPhone}
                                        onChange={(val) => {
                                            setForm((prev) => ({ ...prev, studioPhone: val }));
                                            if (fieldErrors.studioPhone) setFieldErrors((prev) => ({ ...prev, studioPhone: null }));
                                        }}
                                        error={fieldErrors.studioPhone}
                                        defaultCountry="+91"
                                        placeholder="98888 55555"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    City / Operating Location
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Mumbai / Bengaluru / Delhi"
                                    value={form.city}
                                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                                    className="w-full bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        {/* Section 2: Owner Details */}
                        <div className="space-y-4 pt-3 border-t border-slate-800">
                            <p className="text-xs font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5" />
                                <span>Studio Owner Account</span>
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Owner Full Name *
                                    </label>
                                    <input
                                        required
                                        type="text"
                                        placeholder="e.g. Amit Sharma"
                                        value={form.ownerName}
                                        onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                                        className="w-full bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                        Owner Email (For Login) *
                                    </label>
                                    <input
                                        required
                                        type="email"
                                        placeholder="amit@example.com"
                                        value={form.ownerEmail}
                                        onChange={(e) => {
                                            setForm({ ...form, ownerEmail: e.target.value });
                                            if (fieldErrors.ownerEmail) setFieldErrors((prev) => ({ ...prev, ownerEmail: null }));
                                        }}
                                        className={`w-full bg-slate-900/90 border ${
                                            fieldErrors.ownerEmail ? 'border-rose-500' : 'border-slate-800'
                                        } rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500`}
                                    />
                                    {fieldErrors.ownerEmail && (
                                        <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{fieldErrors.ownerEmail}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Password *
                                    </label>
                                    <input
                                        required
                                        type="password"
                                        minLength={6}
                                        placeholder="At least 6 characters"
                                        value={form.password}
                                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                                        className="w-full bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                                        Confirm Password *
                                    </label>
                                    <input
                                        required
                                        type="password"
                                        minLength={6}
                                        placeholder="Repeat your password"
                                        value={form.confirmPassword}
                                        onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                                        className="w-full bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Subscription Plan Selection */}
                        <div className="space-y-3 pt-3 border-t border-slate-800">
                            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                                Choose Subscription Plan
                            </label>

                            <div className={`grid grid-cols-1 ${plans.length === 1 ? 'sm:grid-cols-1' : plans.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-3`}>
                                {plans.map((p) => {
                                    const isSelected = form.planId === p.id;
                                    return (
                                        <div
                                            key={p.id}
                                            onClick={() => setForm({ ...form, planId: p.id })}
                                            className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                                                isSelected
                                                    ? 'bg-indigo-600/20 border-indigo-500 ring-2 ring-indigo-500/50'
                                                    : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                                            }`}
                                        >
                                            <div>
                                                <div className="flex items-center justify-between">
                                                    <span className="font-bold text-xs text-white">{p.name}</span>
                                                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />}
                                                </div>
                                                <p className="text-[10px] text-slate-400 mt-0.5">
                                                    {p.maxStaff >= 999 ? 'Unlimited' : p.maxStaff} Staff • {p.maxProjects >= 9999 ? 'Unlimited' : p.maxProjects} Shoots • {p.trialDays}-Day Trial
                                                </p>
                                            </div>
                                            <p className="text-sm font-extrabold text-white mt-2">
                                                ₹{Number(p.price).toLocaleString('en-IN')}<span className="text-[10px] font-normal text-slate-400">/yr</span>
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Terms consent */}
                        <div className="pt-2">
                            <label className="flex items-start gap-2.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={form.agreeTerms}
                                    onChange={(e) => setForm({ ...form, agreeTerms: e.target.checked })}
                                    className="w-4 h-4 rounded text-indigo-600 bg-slate-900 border-slate-700 mt-0.5 focus:ring-0"
                                />
                                <span className="text-xs text-slate-400">
                                    I agree to the PhotoStudio OS Subscription Terms of Service, independent tenant data isolation policy, and privacy agreement.
                                </span>
                            </label>
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs rounded-xl transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                            <span>{submitting ? 'Creating Studio Workspace...' : 'Complete Studio Registration'}</span>
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    </form>
                </div>

                <div className="text-center text-xs text-slate-500 space-x-4">
                    <span>Already have a studio?</span>
                    <Link href="/login" className="text-indigo-400 hover:text-indigo-300 font-semibold underline">
                        Sign In here
                    </Link>
                    <span>•</span>
                    <Link href="/pricing" className="text-slate-400 hover:text-white">
                        View Plan Pricing
                    </Link>
                </div>
            </div>
        </div>
    );
};
