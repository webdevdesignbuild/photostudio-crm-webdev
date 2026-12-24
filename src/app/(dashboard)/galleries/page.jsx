'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { PhotoDelivery } from '@/client/pages/PhotoDelivery';
export default function Page() {
    return (
        <StudioRoute>
            <PhotoDelivery />
        </StudioRoute>
    );
}
