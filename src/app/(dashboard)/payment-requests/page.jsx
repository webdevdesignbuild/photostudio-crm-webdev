'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { PaymentRequests } from '@/client/pages/PaymentRequests';
export default function Page() {
    return (
        <StudioRoute>
            <PaymentRequests />
        </StudioRoute>
    );
}
