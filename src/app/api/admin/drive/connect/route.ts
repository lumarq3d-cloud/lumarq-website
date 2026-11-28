import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { getAdmin } from '@/lib/auth';
import { driveEnv } from '@/lib/env';
import { authUrl } from '@/lib/drive/google';

export async function GET(req: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.redirect(new URL('/admin/login', req.url));
  if (!driveEnv().configured) return NextResponse.redirect(new URL('/admin/backups?error=not-configured', req.url));
  const state = randomBytes(24).toString('hex');
  const res = NextResponse.redirect(authUrl(state));
  res.cookies.set('lq_drive_state', state, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/admin/drive', maxAge: 600 });
  return res;
}
