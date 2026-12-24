import { NextResponse } from 'next/server';
import { config } from '@/server/config/index.js';

export const dynamic = 'force-dynamic';

export async function GET() {
    return NextResponse.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        environment: config.nodeEnv,
        service: 'Photography Studio CRM Full-Stack App (Next.js)',
    });
}
