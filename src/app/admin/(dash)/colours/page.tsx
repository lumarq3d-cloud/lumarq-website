import { requireAdmin } from '@/lib/auth';
import { rowsOf } from '@/lib/admin/data';
import Link from 'next/link';
import { RecordManager } from '@/components/admin/RecordManager';
export const metadata = { title: 'Product Colours' };
export default async function Page() {
  const admin = await requireAdmin();
  const [rows, finishes] = await Promise.all([rowsOf(admin, 'colours'), rowsOf(admin, 'finishes')]);
  return <RecordManager resourceKey="colours" rows={rows.map((r) => ({ ...r, finish_name: finishes.find((f) => f.id === r.finish_id)?.name ?? '—' }))}
    options={{ finishes: finishes.map((f) => ({ value: f.id, label: String(f.name) })) }} defaults={{ is_enabled: true, hex: '#F4F2EC' }}
    headerExtra={<Link href="/admin/finishes" className="inline-flex min-h-[42px] items-center border border-stone bg-white px-4 text-xs font-semibold uppercase tracking-[0.12em]">Manage finishes</Link>} />;
}
