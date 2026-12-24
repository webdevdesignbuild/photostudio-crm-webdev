'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { StudioSettings } from '@/client/pages/StudioSettings';
export default function Page() {
    return (
        <StudioRoute>
            <StudioSettings />
        </StudioRoute>
    );
}
