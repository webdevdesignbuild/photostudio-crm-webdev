'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { Assets } from '@/client/pages/Assets';
export default function Page() {
    return (
        <StudioRoute>
            <Assets />
        </StudioRoute>
    );
}
