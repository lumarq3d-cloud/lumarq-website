import { requireAdmin } from '@/lib/auth';
import { productOptions, rowsOf } from '@/lib/admin/data';
import { RecordManager } from '@/components/admin/RecordManager';
export const metadata = { title: 'Inspiration' };
export default async function Page() {
  const admin = await requireAdmin();
  const [rows, products] = await Promise.all([rowsOf(admin, 'inspiration_collections'), productOptions(admin)]);
  return <RecordManager resourceKey="inspiration" rows={rows.map((r) => ({ ...r, product_count: (r.product_ids as string[]).length }))} options={{ products }} defaults={{ is_enabled: true, product_ids: [] }}
    rowActions={Object.fromEntries(rows.map((r) => [r.id, [{ label: 'View', href: `/inspiration/${r.slug}`, external: true }]]))} />;
}
