'use client';

import React from 'react';
import { ErrorBoundary } from '@/client/components/common/ErrorBoundary';
import { ThemeProvider } from '@/client/context/ThemeContext';
import { AuthProvider } from '@/client/context/AuthContext';
import { NotificationProvider } from '@/client/context/NotificationContext';
import { SidebarProvider } from '@/client/context/SidebarContext';

export function Providers({ children }) {
    return (
        <ErrorBoundary>
            <ThemeProvider>
                <AuthProvider>
                    <NotificationProvider>
                        <SidebarProvider>{children}</SidebarProvider>
                    </NotificationProvider>
                </AuthProvider>
            </ThemeProvider>
        </ErrorBoundary>
    );
}
