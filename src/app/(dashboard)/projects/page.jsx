'use client';
import React from 'react';
import { StudioRoute } from '@/app/routeGuards';
import { Projects } from '@/client/pages/Projects';
export default function Page() {
    return (
        <StudioRoute>
            <Projects />
        </StudioRoute>
    );
}
