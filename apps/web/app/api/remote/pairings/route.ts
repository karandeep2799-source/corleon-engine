import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';
import { createSecret, digest, isRemoteAdmin, remoteAccessEnabled } from '../../../../lib/remote-security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!remoteAccessEnabled()) {
    return NextResponse.json({ error: 'Remote access is disabled.' }, { status: 503 });
  }
  if (!process.env.CORLEON_REMOTE_ADMIN_TOKEN) {
    return NextResponse.json({ error: 'Remote administration is not configured.' }, { status: 503 });
  }
  if (!isRemoteAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const rawCode = createSecret(24);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  try {
    await prisma.remotePairing.create({
      data: { codeHash: digest(rawCode), expiresAt },
    });
    await prisma.remoteAuditEvent.create({
      data: { action: 'PAIRING_CREATED', outcome: 'SUCCESS', metadata: { expiresAt: expiresAt.toISOString() } },
    });
    return NextResponse.json(
      { code: rawCode, expiresAt: expiresAt.toISOString(), oneTime: true },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('Remote pairing creation failed:', error);
    return NextResponse.json({ error: 'Could not create a pairing code.' }, { status: 500 });
  }
}
