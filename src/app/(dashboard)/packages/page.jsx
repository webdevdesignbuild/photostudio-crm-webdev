'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { Packages } from '@/client/pages/Packages';
export default function Page() {
    return (
        <StudioRoute>
            <Packages />
        </StudioRoute>
    );
}
