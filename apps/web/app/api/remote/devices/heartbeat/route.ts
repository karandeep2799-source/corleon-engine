import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/prisma';
import { bearerToken, digest, remoteAccessEnabled } from '../../../../../lib/remote-security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!remoteAccessEnabled()) {
    return NextResponse.json({ error: 'Remote access is disabled.' }, { status: 503 });
  }
  const token = bearerToken(request);
  if (!token) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  try {
    const device = await prisma.remoteDevice.findUnique({
      where: { tokenHash: digest(token) },
      select: { id: true, revokedAt: true },
    });
    if (!device || device.revokedAt) {
      return NextResponse.json({ error: 'Device credential is invalid or revoked.' }, { status: 401 });
    }
    await prisma.remoteDevice.update({
      where: { id: device.id },
      data: { lastSeenAt: new Date() },
    });
    return NextResponse.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Remote heartbeat failed:', error);
    return NextResponse.json({ error: 'Remote heartbeat unavailable.' }, { status: 503 });
  }
}
