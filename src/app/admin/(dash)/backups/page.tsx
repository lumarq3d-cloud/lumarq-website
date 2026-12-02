import { requireAdmin } from '@/lib/auth';
import { driveEnv, publicEnv } from '@/lib/env';
import { serviceClient } from '@/lib/supabase/service';
import { BackupsPanel } from './BackupsPanel';
export const metadata = { title: 'Google Drive Backups' };
const ERR: Record<string, string> = { state: 'The connection request expired. Please try again.', denied: 'Google access was not granted.', 'no-refresh': 'Google did not grant offline access. Remove LUMARQ at myaccount.google.com/permissions and connect again.', exchange: 'Google sign-in failed. Check GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel.', key: 'TOKEN_ENCRYPTION_KEY in Vercel is not a valid key. Generate a new one and redeploy.', scope: 'Drive permission was not granted.', 'not-configured': 'Google Drive is not configured on the server yet (see the setup steps below).' };
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; connected?: string }> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const { data: tok } = await serviceClient().from('integration_tokens').select('account_email,schedule,connected_at,root_folder_id').eq('provider', 'google_drive').maybeSingle();
  const { data: history } = await admin.supabase.from('backup_records').select('*').order('started_at', { ascending: false }).limit(20);
  return <BackupsPanel configured={driveEnv().configured} connection={tok} history={history || []} error={sp.error ? ERR[sp.error] || 'Something went wrong.' : null} connected={sp.connected === '1'} redirect={`${publicEnv.siteUrl}/api/admin/drive/callback`} />;
}
