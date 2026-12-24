'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { ClientDetail } from '@/client/pages/ClientDetail';
export default function Page() {
    return (
        <StudioRoute>
            <ClientDetail />
        </StudioRoute>
    );
}
