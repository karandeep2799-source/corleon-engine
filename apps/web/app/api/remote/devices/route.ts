import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';
import { isRemoteAdmin, remoteAccessEnabled } from '../../../../lib/remote-security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!remoteAccessEnabled()) return NextResponse.json({ error: 'Remote access is disabled.' }, { status: 503 });
  if (!process.env.CORLEON_REMOTE_ADMIN_TOKEN) return NextResponse.json({ error: 'Remote administration is not configured.' }, { status: 503 });
  if (!isRemoteAdmin(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  try {
    const devices = await prisma.remoteDevice.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, platform: true, lastSeenAt: true, revokedAt: true, createdAt: true },
      take: 100,
    });
    return NextResponse.json({ devices }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Remote device listing failed:', error);
    return NextResponse.json({ error: 'Could not list remote devices.' }, { status: 503 });
  }
}
