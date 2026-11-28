import { requireAdmin } from '@/lib/auth';
import { rowsOf } from '@/lib/admin/data';
import { RecordManager, type RowAction } from '@/components/admin/RecordManager';
import { publishPage } from '../actions';
export const metadata = { title: 'Website Pages' };
export default async function Page() {
  const admin = await requireAdmin();
  const rows = await rowsOf(admin, 'website_pages');
  const shaped = rows.map((r) => ({ ...r, draft_title: r.draft_title ?? r.title, draft_body: r.draft_body ?? r.body, has_draft: r.draft_title != null || r.draft_body != null })) as ({ id: string } & Record<string, any>)[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  const publish = async (id: string) => { 'use server'; return publishPage(id, true); };
  const unpublish = async (id: string) => { 'use server'; return publishPage(id, false); };
  const actions: Record<string, RowAction[]> = Object.fromEntries(shaped.map((r) => [r.id, [
    { label: 'Preview', href: `/admin/preview/page/${r.id}`, external: true },
    ...(r.has_draft || r.status !== 'published' ? [{ label: 'Publish', run: publish }] : []),
    ...(r.status === 'published' ? [{ label: 'Unpublish', run: unpublish }] : []),
  ]]));
  return <RecordManager resourceKey="pages" rows={shaped} rowActions={actions} defaults={{ layout: 'standard', draft_body: '' }} />;
}
