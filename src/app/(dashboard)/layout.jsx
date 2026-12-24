'use client';

import React, { Suspense } from 'react';
import { ProtectedRoute } from '../routeGuards';
import { AppLayout } from '@/client/components/layout/AppLayout';

export default function DashboardGroupLayout({ children }) {
    return (
        <ProtectedRoute>
            <AppLayout>
                <Suspense
                    fallback={
                        <div className="flex items-center justify-center min-h-[50vh]">
                            <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
                        </div>
                    }
                >
                    {children}
                </Suspense>
            </AppLayout>
        </ProtectedRoute>
    );
}
