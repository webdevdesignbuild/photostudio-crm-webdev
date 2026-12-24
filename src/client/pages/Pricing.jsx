'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '../api/client';
import { Camera, CheckCircle2, Sparkles, ArrowRight, ShieldCheck, Zap, HelpCircle } from 'lucide-react';
import { ThemeToggle } from '../components/common/ThemeToggle';

export const Pricing = () => {
    const router = useRouter();
    const [plans, setPlans] = useState([]);
    const [platform, setPlatform] = useState({});
    const [loading, setLoading] = useState(true);
    const [billingInterval, setBillingInterval] = useState('yearly'); // 'yearly' or 'monthly'

    useEffect(() => {
        const fetchPlans = async () => {
            try {
                setLoading(true);
                const res = await api.get('/public/plans');
                setPlans(res.plans || []);
                setPlatform(res.platform || {});
            } catch (err) {
                console.error('Failed to load plans:', err);
            } finally {
                setLoading(false);
            }
        };
        fetchPlans();
    }, []);

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
            {/* Top Navigation */}
            <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30">
                            <Camera className="w-5 h-5" />
                        </div>
                        <div className="flex flex-col">
                            <span className="font-bold text-base tracking-tight text-white">PhotoStudio OS</span>
                            <span className="text-[10px] text-indigo-400 font-semibold tracking-wider uppercase">Cloud Platform</span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-4">
                        <ThemeToggle />
                        <Link
                            href="/login"
                            className="text-xs font-semibold text-slate-300 hover:text-white transition-colors px-3 py-2"
                        >
                            Sign In
                        </Link>
                        <Link
                            href="/register"
                            className="text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl transition-all shadow-lg shadow-indigo-600/30"
                        >
                            Start Free Trial
                        </Link>
                    </div>
                </div>
            </header>

            {/* Hero Section */}
            <section className="py-16 md:py-24 px-6 text-center max-w-4xl mx-auto space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Transparent, Predictable Studio Subscriptions</span>
                </div>

                <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-white">
                    Supercharge Your Studio. <br />
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
                        One Platform, Zero Hassle.
                    </span>
                </h1>

                <p className="text-base md:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
                    Client CRM, multi-event wedding shoot coordination, serialized gear tracking, client proofing galleries, and automated WhatsApp/email payment reminders.
                </p>

                {/* Billing Interval Toggle */}
                <div className="flex items-center justify-center pt-4">
                    <div className="bg-slate-900 border border-slate-800 p-1 rounded-2xl flex items-center gap-1 shadow-inner">
                        <button
                            type="button"
                            onClick={() => setBillingInterval('yearly')}
                            className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${
                                billingInterval === 'yearly'
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            Yearly Billing <span className="text-[10px] text-emerald-300 bg-emerald-500/20 px-1.5 py-0.5 rounded-md ml-1">Save 20%</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setBillingInterval('monthly')}
                            className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${
                                billingInterval === 'monthly'
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            Monthly Billing
                        </button>
                    </div>
                </div>
            </section>

            {/* Plans Grid */}
            <main className="max-w-7xl mx-auto px-6 pb-24 flex-1">
                {loading ? (
                    <div className="flex items-center justify-center min-h-[300px]">
                        <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                    </div>
                ) : (
                    <div className={`grid grid-cols-1 ${plans.length === 1 ? 'max-w-xl mx-auto' : plans.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'} gap-8 items-stretch`}>
                        {plans.map((p, idx) => {
                            const isPopular = plans.length === 1 || idx === 1; // Featured plan
                            const displayPrice = billingInterval === 'monthly' ? Math.round(p.price / 10) : p.price;

                            return (
                                <div
                                    key={p.id}
                                    className={`relative rounded-3xl p-8 flex flex-col justify-between transition-all duration-300 backdrop-blur-xl ${
                                        isPopular
                                            ? 'bg-gradient-to-b from-slate-900/90 to-purple-950/40 border-2 border-purple-500/50 shadow-2xl shadow-purple-600/20 scale-105 z-10'
                                            : 'bg-slate-900/60 border border-slate-800 hover:border-slate-700 shadow-xl'
                                    }`}
                                >
                                    {isPopular && (
                                        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-[10px] font-extrabold uppercase px-3 py-1 rounded-full tracking-wider shadow-lg whitespace-nowrap">
                                            {plans.length === 1 ? '14-Day Free Trial • Full Access' : 'Most Popular Choice'}
                                        </div>
                                    )}

                                    <div className="space-y-6">
                                        <div>
                                            <h3 className="text-xl font-bold text-white">{p.name}</h3>
                                            <p className="text-xs text-slate-400 mt-1 min-h-[36px]">{p.description}</p>
                                        </div>

                                        <div className="flex items-baseline gap-1">
                                            <span className="text-4xl font-extrabold text-white">
                                                ₹{Number(displayPrice).toLocaleString('en-IN')}
                                            </span>
                                            <span className="text-xs text-slate-400 font-medium">
                                                /{billingInterval === 'yearly' ? 'year' : 'month'}
                                            </span>
                                        </div>

                                        <div className="pt-2 pb-4 border-b border-slate-800/80 space-y-2 text-xs text-slate-300">
                                            <div className="flex items-center gap-2">
                                                <Zap className="w-4 h-4 text-indigo-400 shrink-0" />
                                                <span>
                                                    <strong>{p.maxStaff >= 999 ? 'Unlimited' : p.maxStaff}</strong> Team Members & Photographers
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Zap className="w-4 h-4 text-indigo-400 shrink-0" />
                                                <span>
                                                    <strong>{p.maxProjects >= 9999 ? 'Unlimited' : p.maxProjects}</strong> Clients & Shoot Projects
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Zap className="w-4 h-4 text-indigo-400 shrink-0" />
                                                <span>
                                                    <strong>{p.maxStorageLinks >= 9999 ? 'Unlimited' : p.maxStorageLinks}</strong> Client Gallery Delivery Links
                                                </span>
                                            </div>
                                        </div>

                                        {/* Features List */}
                                        <div className="space-y-2.5">
                                            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                                Included Features
                                            </p>
                                            {p.features && p.features.map((feat, fIdx) => (
                                                <div key={fIdx} className="flex items-center gap-2.5 text-xs text-slate-300">
                                                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                                    <span>{feat}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="pt-8">
                                        <button
                                            type="button"
                                            onClick={() => router.push(`/register?planId=${p.id}&interval=${billingInterval}`)}
                                            className={`w-full py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                                isPopular
                                                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-lg shadow-purple-600/30'
                                                    : 'bg-slate-800 hover:bg-slate-700 text-white'
                                            }`}
                                        >
                                            <span>Start {p.trialDays}-Day Free Trial</span>
                                            <ArrowRight className="w-4 h-4" />
                                        </button>
                                        <p className="text-[10px] text-center text-slate-500 mt-2">
                                            No credit card required. Instant 14-day access to full CRM.
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Trust & Guarantees */}
                <section className="mt-20 pt-12 border-t border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-8 text-center md:text-left">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-white">Complete Tenant Isolation</h4>
                            <p className="text-xs text-slate-400 mt-1">
                                Your clients, finances, photoshoots, and gear records are strictly private and isolated.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center shrink-0">
                            <Zap className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-white">Easy UPI & Bank Transfer</h4>
                            <p className="text-xs text-slate-400 mt-1">
                                Pay via UPI QR, NEFT/IMPS, or bank transfer with instant administrator receipt generation.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                            <HelpCircle className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-white">Dedicated Support</h4>
                            <p className="text-xs text-slate-400 mt-1">
                                Need custom duration or bespoke billing terms? Contact our team at {platform.supportEmail || 'support@photostudio.io'}.
                            </p>
                        </div>
                    </div>
                </section>
            </main>

            {/* Footer */}
            <footer className="border-t border-slate-900 bg-slate-950/80 py-8 text-center text-xs text-slate-500">
                <p>© {new Date().getFullYear()} PhotoStudio OS SaaS Platform. All photography studio data is encrypted and secure.</p>
            </footer>
        </div>
    );
};
