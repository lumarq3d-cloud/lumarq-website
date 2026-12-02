import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getAdmin } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { encryptSecret } from '@/lib/security';
import { serviceClient } from '@/lib/supabase/service';
import { DRIVE_SCOPE, exchangeCode } from '@/lib/drive/google';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (q: string) => NextResponse.redirect(new URL(`/admin/backups?${q}`, url.origin));
  const admin = await getAdmin();
  if (!admin) return NextResponse.redirect(new URL('/admin/login', url.origin));
  const jar = await cookies();
  const expected = jar.get('lq_drive_state')?.value;
  jar.delete('lq_drive_state');
  if (!expected || url.searchParams.get('state') !== expected) return back('error=state');
  if (url.searchParams.get('error')) return back('error=denied');
  const code = url.searchParams.get('code');
  if (!code) return back('error=denied');
  try {
    const t = await exchangeCode(code);
    if (!t.refresh_token) return back('error=no-refresh');
    if (t.scope && !t.scope.includes(DRIVE_SCOPE)) return back('error=scope');
    await serviceClient().from('integration_tokens').upsert({ provider: 'google_drive', account_email: t.email, encrypted_refresh_token: encryptSecret(t.refresh_token), scope: t.scope || DRIVE_SCOPE, connected_at: new Date().toISOString() });
    await logActivity(admin, 'connected Google Drive', 'backups', null, { account: t.email });
    return back('connected=1');
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('[drive] connect failed:', msg);
    return back(msg.includes('TOKEN_ENCRYPTION_KEY') ? 'error=key' : 'error=exchange');
  }
}
