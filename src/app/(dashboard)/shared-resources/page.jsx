'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { ResourceSharing } from '@/client/pages/ResourceSharing';
export default function Page() {
    return (
        <StudioRoute>
            <ResourceSharing />
        </StudioRoute>
    );
}
