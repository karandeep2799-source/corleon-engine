import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Public, non-sensitive capability status. This endpoint intentionally does not
 * reveal provider credentials, account state, or internal configuration.
 * Feature flags are informational only and never authorize execution.
 */
export async function GET() {
  return NextResponse.json(
    {
      product: 'corleon-exchange',
      mode: 'foundation',
      marketData: {
        enabled: false,
        provider: null,
        message: 'No licensed market-data provider is configured.',
      },
      paperTrading: { enabled: false },
      portfolio: { enabled: false },
      fiat: { enabled: false },
      custody: { enabled: false },
      orderExecution: { enabled: false },
      derivatives: { enabled: false },
      realMoneyEnabled: false,
      asOf: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}
