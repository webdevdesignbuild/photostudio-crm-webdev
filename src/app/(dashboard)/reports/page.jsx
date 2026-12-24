'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { Reports } from '@/client/pages/Reports';
export default function Page() {
    return (
        <StudioRoute>
            <Reports />
        </StudioRoute>
    );
}
