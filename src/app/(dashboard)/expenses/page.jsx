'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { ExpenseManager } from '@/client/pages/ExpenseManager';
export default function Page() {
    return (
        <StudioRoute>
            <ExpenseManager />
        </StudioRoute>
    );
}
