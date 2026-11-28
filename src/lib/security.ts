import 'server-only';
import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { headers } from 'next/headers';
import { serverEnv, driveEnv } from '@/lib/env';
import { serviceClient } from '@/lib/supabase/service';

export function hashKey(value: string) {
  return createHash('sha256').update(serverEnv().hashSalt + ':' + value).digest('hex');
}

export async function clientIp() {
  const h = await headers();
  return (h.get('x-forwarded-for')?.split(',')[0] || h.get('x-real-ip') || 'unknown').trim();
}

// Sliding-window rate limit stored in Postgres (works across serverless instances).
export async function rateLimit(bucket: string, key: string, limit: number, windowSeconds: number) {
  const db = serviceClient();
  const keyHash = hashKey(`${bucket}:${key}`);
  const since = new Date(Date.now() - windowSeconds * 1000).toISOString();
  const { count } = await db
    .from('rate_limits')
    .select('*', { count: 'exact', head: true })
    .eq('bucket', bucket)
    .eq('key_hash', keyHash)
    .gte('created_at', since);
  if ((count ?? 0) >= limit) return { ok: false as const, retryAfter: windowSeconds };
  await db.from('rate_limits').insert({ bucket, key_hash: keyHash });
  // Opportunistic cleanup of old rows
  if (Math.random() < 0.02) {
    await db.from('rate_limits').delete().lt('created_at', new Date(Date.now() - 86400_000).toISOString());
  }
  return { ok: true as const };
}

// AES-256-GCM for secrets stored in the database (Google refresh token).
function key() {
  const k = driveEnv().encryptionKey;
  if (!k) throw new Error('TOKEN_ENCRYPTION_KEY is not set');
  const buf = Buffer.from(k, 'base64');
  if (buf.length !== 32) throw new Error('TOKEN_ENCRYPTION_KEY must be 32 bytes, base64-encoded');
  return buf;
}
export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function decryptSecret(payload: string) {
  const [iv, tag, enc] = payload.split('.').map((s) => Buffer.from(s, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}
