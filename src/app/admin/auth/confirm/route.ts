import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { sessionClient } from '@/lib/supabase/server';

// One-time links (set-password, invite, recovery) created by `npm run admin:create` or
// Supabase email templates that use {{ .TokenHash }}.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token_hash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  if (token_hash && type && ['invite', 'recovery', 'magiclink', 'email'].includes(type)) {
    const supabase = await sessionClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    if (!error) return NextResponse.redirect(new URL('/admin/reset-password', url.origin));
  }
  return NextResponse.redirect(new URL('/admin/login?error=link', url.origin));
}
