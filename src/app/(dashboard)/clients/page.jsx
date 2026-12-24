'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { Clients } from '@/client/pages/Clients';
export default function Page() {
    return (
        <StudioRoute>
            <Clients />
        </StudioRoute>
    );
}
