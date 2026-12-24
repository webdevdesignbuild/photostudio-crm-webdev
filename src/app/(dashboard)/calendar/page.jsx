'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { CalendarView } from '@/client/pages/CalendarView';
export default function Page() {
    return (
        <StudioRoute>
            <CalendarView />
        </StudioRoute>
    );
}
