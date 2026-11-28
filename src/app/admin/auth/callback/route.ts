import { NextResponse } from 'next/server';
import { sessionClient } from '@/lib/supabase/server';

// Handles password-reset and invitation links from Supabase Auth emails.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next') || '/admin';
  const safeNext = next.startsWith('/admin') ? next : '/admin';
  if (code) {
    const supabase = await sessionClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
  }
  return NextResponse.redirect(new URL('/admin/login?error=link', url.origin));
}
