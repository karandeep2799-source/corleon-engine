import { NextResponse } from 'next/server';
import { massiveCredentialsConfigured, MASSIVE_DATASETS } from '../../../../src/lib/massive-flat-files';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    provider: 'Massive',
    service: 'historical-us-equities',
    configured: massiveCredentialsConfigured(),
    endpoint: process.env.MASSIVE_S3_ENDPOINT ?? 'https://files.massive.com',
    bucket: process.env.MASSIVE_S3_BUCKET ?? 'flatfiles',
    datasets: Object.entries(MASSIVE_DATASETS).map(([id, prefix]) => ({ id, prefix })),
    capabilities: ['daily-aggregates', 'minute-aggregates', 'trades', 'quotes'],
    mode: 'read-only-historical-data',
    timestamp: new Date().toISOString(),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
