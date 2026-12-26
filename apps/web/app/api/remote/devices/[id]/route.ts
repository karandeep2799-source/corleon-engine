import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/prisma';
import { isRemoteAdmin, remoteAccessEnabled } from '../../../../../lib/remote-security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!remoteAccessEnabled()) return NextResponse.json({ error: 'Remote access is disabled.' }, { status: 503 });
  if (!process.env.CORLEON_REMOTE_ADMIN_TOKEN) return NextResponse.json({ error: 'Remote administration is not configured.' }, { status: 503 });
  if (!isRemoteAdmin(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  const { id } = await context.params;
  if (!id || id.length > 64) return NextResponse.json({ error: 'Invalid device id.' }, { status: 400 });

  try {
    const result = await prisma.$transaction(async (tx) => {
      const device = await tx.remoteDevice.updateMany({
        where: { id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (device.count === 0) return false;
      await tx.remoteAuditEvent.create({
        data: { deviceId: id, action: 'DEVICE_REVOKED', outcome: 'SUCCESS' },
      });
      return true;
    });
    return result
      ? NextResponse.json({ status: 'revoked' }, { headers: { 'Cache-Control': 'no-store' } })
      : NextResponse.json({ error: 'Device not found or already revoked.' }, { status: 404 });
  } catch (error) {
    console.error('Remote device revocation failed:', error);
    return NextResponse.json({ error: 'Could not revoke remote device.' }, { status: 503 });
  }
}
