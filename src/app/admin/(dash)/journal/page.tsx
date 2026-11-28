import { requireAdmin } from '@/lib/auth';
import { productOptions, rowsOf } from '@/lib/admin/data';
import { RecordManager } from '@/components/admin/RecordManager';
export const metadata = { title: 'Journal' };
export default async function Page() {
  const admin = await requireAdmin();
  const [rows, products] = await Promise.all([rowsOf(admin, 'journal_articles', { column: 'created_at', ascending: false }), productOptions(admin)]);
  return <RecordManager resourceKey="journal" rows={rows} options={{ products }} defaults={{ status: 'draft', author: '', related_product_ids: [], body: '' }}
    rowActions={Object.fromEntries(rows.map((r) => [r.id, [{ label: r.status === 'published' ? 'View' : 'Preview', href: r.status === 'published' ? `/journal/${r.slug}` : `/admin/preview/article/${r.id}`, external: true }]]))} />;
}
