'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { ProjectDetail } from '@/client/pages/ProjectDetail';
export default function Page() {
    return (
        <StudioRoute>
            <ProjectDetail />
        </StudioRoute>
    );
}
