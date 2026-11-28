import { requireAdmin } from '@/lib/auth';
import { rowsOf } from '@/lib/admin/data';
import { RecordManager } from '@/components/admin/RecordManager';
export const metadata = { title: 'Navigation' };
const LOC: Record<string, string> = { header: 'Header', footer_explore: 'Footer · Explore', footer_company: 'Footer · Company', footer_legal: 'Footer · Legal' };
export default async function Page() {
  const admin = await requireAdmin();
  const rows = await rowsOf(admin, 'navigation_items');
  const order = Object.keys(LOC);
  rows.sort((a, b) => order.indexOf(String(a.location)) - order.indexOf(String(b.location)) || Number(a.sort_order) - Number(b.sort_order));
  return <RecordManager resourceKey="navigation" rows={rows.map((r) => ({ ...r, location_label: LOC[String(r.location)] }))} defaults={{ location: 'header', is_enabled: true }} />;
}
