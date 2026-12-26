import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { NextRequest } from 'next/server';

export function remoteAccessEnabled(): boolean {
  return process.env.CORLEON_REMOTE_ACCESS_ENABLED === 'true';
}

export function digest(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createSecret(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function constantTimeSecretMatch(expected: string | undefined, provided: string | null): boolean {
  if (!expected || !provided) return false;
  const left = Buffer.from(expected, 'utf8');
  const right = Buffer.from(provided, 'utf8');
  return left.length === right.length && timingSafeEqual(left, right);
}

export function isRemoteAdmin(request: NextRequest): boolean {
  return constantTimeSecretMatch(
    process.env.CORLEON_REMOTE_ADMIN_TOKEN,
    request.headers.get('x-corleon-remote-admin-token'),
  );
}

export function bearerToken(request: NextRequest): string | null {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 32 && token.length <= 256 ? token : null;
}
