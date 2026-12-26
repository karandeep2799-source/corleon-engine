import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/prisma';
import { createSecret, digest, remoteAccessEnabled } from '../../../../../lib/remote-security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ClaimBody = { code?: unknown; name?: unknown; platform?: unknown };

export async function POST(request: NextRequest) {
  if (!remoteAccessEnabled()) {
    return NextResponse.json({ error: 'Remote access is disabled.' }, { status: 503 });
  }

  let body: ClaimBody;
  try {
    body = await request.json() as ClaimBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.code !== 'string' || body.code.length < 20 || body.code.length > 128) {
    return NextResponse.json({ error: 'A valid pairing code is required.' }, { status: 400 });
  }
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 80) {
    return NextResponse.json({ error: 'Device name must be 1–80 characters.' }, { status: 400 });
  }
  const platform = typeof body.platform === 'string' ? body.platform.slice(0, 40) : null;
  const token = createSecret(32);
  const now = new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const pairing = await tx.remotePairing.findFirst({
        where: { codeHash: digest(body.code as string), consumedAt: null, expiresAt: { gt: now } },
        select: { id: true },
      });
      if (!pairing) return null;

      const consumed = await tx.remotePairing.updateMany({
        where: { id: pairing.id, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) return null;

      const device = await tx.remoteDevice.create({
        data: { name: body.name.trim(), platform, tokenHash: digest(token), lastSeenAt: now },
        select: { id: true, name: true, platform: true, createdAt: true },
      });
      await tx.remoteAuditEvent.create({
        data: { deviceId: device.id, action: 'DEVICE_PAIRED', outcome: 'SUCCESS' },
      });
      return device;
    });

    if (!result) return NextResponse.json({ error: 'Pairing code is invalid, expired, or already used.' }, { status: 410 });
    return NextResponse.json(
      { device: result, token, tokenType: 'Bearer' },
      { headers: { 'Cache-Control': 'no-store', Pragma: 'no-cache' } },
    );
  } catch (error) {
    console.error('Remote device claim failed:', error);
    return NextResponse.json({ error: 'Could not enroll this device.' }, { status: 500 });
  }
}
