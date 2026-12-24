'use client';
import React from 'react';
import { SaasAdminRoute } from '@/app/routeGuards';
import { SaasAdmin } from '@/client/pages/SaasAdmin';
export default function SaasAdminPage() {
    return (
        <SaasAdminRoute>
            <SaasAdmin />
        </SaasAdminRoute>
    );
}
