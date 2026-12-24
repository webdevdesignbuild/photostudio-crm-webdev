'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { EventFinancialSummary } from '@/client/pages/EventFinancialSummary';
export default function Page() {
    return (
        <StudioRoute>
            <EventFinancialSummary />
        </StudioRoute>
    );
}
