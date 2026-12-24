'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { Invoices } from '@/client/pages/Invoices';
export default function Page() {
    return (
        <StudioRoute>
            <Invoices />
        </StudioRoute>
    );
}
