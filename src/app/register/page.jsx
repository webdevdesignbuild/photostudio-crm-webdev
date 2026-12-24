'use client';
import React, { Suspense } from 'react';
import { Register } from '@/client/pages/Register';
export default function RegisterPage() {
    return (
        <Suspense fallback={null}>
            <Register />
        </Suspense>
    );
}
