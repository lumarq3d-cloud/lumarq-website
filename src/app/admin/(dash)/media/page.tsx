import { requireAdmin } from '@/lib/auth';
import { MediaLibrary } from './MediaLibrary';
export const metadata = { title: 'Media Library' };
export default async function Page({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  const admin = await requireAdmin();
  const { folder = '' } = await searchParams;
  let q = admin.supabase.from('media_assets').select('*').order('created_at', { ascending: false }).limit(300);
  if (/^[a-z0-9-]+$/.test(folder)) q = q.eq('folder', folder);
  const [{ data }, { data: folders }] = await Promise.all([q, admin.supabase.from('media_assets').select('folder')]);
  return <MediaLibrary items={data || []} folders={[...new Set((folders || []).map((f) => f.folder))].sort()} current={folder} />;
}
