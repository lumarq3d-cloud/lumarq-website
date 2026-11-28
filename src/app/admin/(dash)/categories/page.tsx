import { requireAdmin } from '@/lib/auth';
import { rowsOf } from '@/lib/admin/data';
import { RecordManager } from '@/components/admin/RecordManager';
export const metadata = { title: 'Categories' };
export default async function Page() {
  const admin = await requireAdmin();
  const rows = await rowsOf(admin, 'categories');
  const top = rows.filter((r) => !r.parent_id);
  // parents first, each followed by its subcategories
  const ordered = top.flatMap((t) => [t, ...rows.filter((r) => r.parent_id === t.id)]).concat(rows.filter((r) => r.parent_id && !top.some((t) => t.id === r.parent_id)));
  const withParent = ordered.map((r) => ({ ...r, parent_name: rows.find((p) => p.id === r.parent_id)?.name ?? '—', display_name: r.parent_id ? `↳ ${r.name}` : r.name }));
  return <RecordManager resourceKey="categories" rows={withParent}
    options={{ topCategories: top.map((t) => ({ value: t.id, label: String(t.name) })) }} defaults={{ is_enabled: true }} />;
}
