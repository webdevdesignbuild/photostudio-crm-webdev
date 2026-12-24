'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { Staff } from '@/client/pages/Staff';
export default function Page() {
    return (
        <StudioRoute>
            <Staff />
        </StudioRoute>
    );
}
