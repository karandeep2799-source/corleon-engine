import { timingSafeEqual, randomUUID } from 'node:crypto';
import { getRun, start } from 'workflow/api';
import { NextRequest, NextResponse } from 'next/server';
import { workflowRuntimeProbe } from '../../../workflows/probe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorized(request: NextRequest): boolean {
  const expected = process.env.CORLEON_WORKFLOW_API_KEY;
  const authorization = request.headers.get('authorization');

  if (!expected || !authorization?.startsWith('Bearer ')) {
    return false;
  }

  const supplied = authorization.slice('Bearer '.length);
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);

  return expectedBuffer.length === suppliedBuffer.length
    && timingSafeEqual(expectedBuffer, suppliedBuffer);
}

export async function POST(request: NextRequest) {
  if (!process.env.CORLEON_WORKFLOW_API_KEY) {
    return NextResponse.json(
      { error: 'Workflow API is not configured.' },
      { status: 503 },
    );
  }

  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const correlationId = randomUUID();
  const run = await start(workflowRuntimeProbe, [{
    correlationId,
    requestedAt: new Date().toISOString(),
  }]);

  return NextResponse.json(
    { runId: run.runId, correlationId, status: 'queued' },
    { status: 202 },
  );
}

export async function GET(request: NextRequest) {
  if (!process.env.CORLEON_WORKFLOW_API_KEY) {
    return NextResponse.json(
      { error: 'Workflow API is not configured.' },
      { status: 503 },
    );
  }

  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const runId = request.nextUrl.searchParams.get('runId');
  if (!runId || !/^[a-zA-Z0-9_./:-]{1,200}$/.test(runId)) {
    return NextResponse.json({ error: 'A valid runId is required.' }, { status: 400 });
  }

  try {
    const run = getRun(runId);
    return NextResponse.json({ runId, status: run.status });
  } catch {
    return NextResponse.json({ error: 'Workflow run not found.' }, { status: 404 });
  }
}
