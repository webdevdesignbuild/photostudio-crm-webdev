'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { Reminders } from '@/client/pages/Reminders';
export default function Page() {
    return (
        <StudioRoute>
            <Reminders />
        </StudioRoute>
    );
}
