import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { isValidTradeDate, listMassiveDailyFiles, MASSIVE_DATASETS, type MassiveDataset } from '../../../../src/lib/massive-flat-files';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function authorized(request: NextRequest) {
  const expected = process.env.CORLEON_AI_ACCESS_TOKEN;
  if (!expected) return false;
  const authorization = request.headers.get('authorization') ?? '';
  const supplied = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }

  const dataset = request.nextUrl.searchParams.get('dataset') ?? 'day_aggs';
  const date = request.nextUrl.searchParams.get('date') ?? '';
  if (!Object.hasOwn(MASSIVE_DATASETS, dataset)) {
    return NextResponse.json({ error: 'Unsupported dataset.' }, { status: 400 });
  }
  if (!isValidTradeDate(date)) {
    return NextResponse.json({ error: 'Date must be a valid YYYY-MM-DD trade date.' }, { status: 400 });
  }

  try {
    const files = await listMassiveDailyFiles(dataset as MassiveDataset, date);
    return NextResponse.json({
      provider: 'Massive',
      dataset,
      date,
      available: files.length > 0,
      files,
      note: 'Flat Files are unadjusted. Apply split/dividend adjustments before return calculations and backtests.',
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    const code = error instanceof Error ? error.message : 'UNKNOWN_ERROR';
    const status = code === 'MASSIVE_S3_NOT_CONFIGURED' ? 503 : code === 'MASSIVE_S3_ACCESS_DENIED' ? 502 : 502;
    const message = code === 'MASSIVE_S3_NOT_CONFIGURED'
      ? 'Massive S3 credentials are not configured.'
      : code === 'MASSIVE_S3_ACCESS_DENIED'
        ? 'Massive denied access. Verify the subscription and S3 credentials.'
        : 'Massive file listing failed. Check upstream availability and configuration.';
    return NextResponse.json({ error: message, code }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}
