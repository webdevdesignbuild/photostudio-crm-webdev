'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/client/context/AuthContext';
import { Dashboard } from '@/client/pages/Dashboard';
import { FreelancerDashboard } from '@/client/pages/FreelancerDashboard';

function LoadingScreen() {
    return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center">
            <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
        </div>
    );
}

export function ProtectedRoute({ children }) {
    const { isAuthenticated, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && !isAuthenticated) {
            router.replace('/login');
        }
    }, [loading, isAuthenticated, router]);

    if (loading || !isAuthenticated) {
        return <LoadingScreen />;
    }

    return <>{children}</>;
}

export function RootRoute() {
    const { user, activeStudio, isFreelancer } = useAuth();
    const router = useRouter();
    const isSaasRoot = user?.systemRole === 'saas_admin' && !activeStudio;

    useEffect(() => {
        if (isSaasRoot) {
            router.replace('/saas-admin');
        }
    }, [isSaasRoot, router]);

    if (isSaasRoot) {
        return <LoadingScreen />;
    }

    return isFreelancer ? <FreelancerDashboard /> : <Dashboard />;
}

export function StudioRoute({ children }) {
    const { user, activeStudio } = useAuth();
    const router = useRouter();
    const isSaasRoot = user?.systemRole === 'saas_admin' && !activeStudio;

    useEffect(() => {
        if (isSaasRoot) {
            router.replace('/saas-admin');
        }
    }, [isSaasRoot, router]);

    if (isSaasRoot) {
        return <LoadingScreen />;
    }

    return <>{children}</>;
}

export function SaasAdminRoute({ children }) {
    const { user } = useAuth();
    const router = useRouter();
    const isAllowed = user?.systemRole === 'saas_admin';

    useEffect(() => {
        if (user && !isAllowed) {
            router.replace('/');
        }
    }, [user, isAllowed, router]);

    if (!isAllowed) {
        return <LoadingScreen />;
    }

    return <>{children}</>;
}
