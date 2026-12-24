'use client';
import React, { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { NotificationDrawer } from './NotificationDrawer';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { AlertTriangle, ArrowRight } from 'lucide-react';

export const AppLayout = ({ children }) => {
    const { activeStudio, subscription, user } = useAuth();
    const { setStudioTheme, setTheme } = useTheme();

    // Automatically sync active studio's branding color theme & typography preferences
    useEffect(() => {
        const cs = activeStudio?.customSettings;
        if (cs?.primaryColor || cs?.themePreset || cs?.fontFamily) {
            setStudioTheme({
                preset: cs.themePreset || 'amber',
                primaryColor: cs.primaryColor || '#d97706',
                accentColor: cs.accentColor || '#ea580c',
                lightBg: cs.lightBg || '#fffbeb',
                themeModePreference: cs.themeModePreference || 'light',
                fontFamily: cs.fontFamily || 'poppins',
            });
            if (cs.themeModePreference === 'dark' || cs.themeModePreference === 'light') {
                const savedTheme = localStorage.getItem('photostudio_theme');
                if (!savedTheme) {
                    setTheme(cs.themeModePreference);
                }
            }
        }
    }, [activeStudio?.studioId, activeStudio?.customSettings, setStudioTheme, setTheme]);
    const isSaasAdmin = user?.systemRole === 'saas_admin';
    const isGracePeriod = subscription?.effectiveStatus === 'past_due';
    const isExpired = subscription?.effectiveStatus === 'expired';

    return (
        <div className="min-h-screen bg-slate-950 flex flex-col font-sans">
            <Navbar />

            {/* Subscription Alert Banner */}
            {!isSaasAdmin && (isGracePeriod || isExpired) && (
                <div
                    className={`px-6 py-2.5 flex items-center justify-between text-xs font-semibold transition-all shadow-md ${
                        isExpired ? 'bg-rose-600 text-white' : 'bg-amber-400 text-slate-950'
                    }`}
                >
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                            {isExpired
                                ? 'Your studio subscription has expired. Database edits are locked in read-only mode.'
                                : `Subscription Past Due: You are currently operating in a 7-day grace period.`}
                        </span>
                    </div>
                    <Link
                        href="/settings"
                        className="underline font-bold hover:opacity-90 flex items-center gap-1 cursor-pointer"
                    >
                        <span>Renew / Submit Payment Proof</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                </div>
            )}

            <div className="flex flex-1 overflow-hidden">
                <Suspense fallback={null}>
                    <Sidebar />
                </Suspense>
                <main className="flex-1 overflow-y-auto p-6 md:p-8 transition-all duration-300">
                    <div className="max-w-7xl mx-auto space-y-8">
                        {children}
                    </div>
                </main>
            </div>
            <NotificationDrawer />
        </div>
    );
};
