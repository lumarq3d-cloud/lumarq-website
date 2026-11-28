import { requireAdmin } from '@/lib/auth';
import { rowsOf } from '@/lib/admin/data';
import { RecordManager, type RowAction } from '@/components/admin/RecordManager';
export const metadata = { title: 'Customer Enquiries' };
export default async function Page() {
  const admin = await requireAdmin();
  const rows = await rowsOf(admin, 'enquiries', { column: 'created_at', ascending: false });
  const { data: products } = await admin.supabase.from('products').select('id,name');
  const shaped = rows.map((r) => ({ ...r, contact: [r.phone, r.email].filter(Boolean).join(' · '), product_name: products?.find((p) => p.id === r.product_id)?.name ?? '—' })) as ({ id: string } & Record<string, any>)[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  const actions: Record<string, RowAction[]> = Object.fromEntries(shaped.filter((r) => r.phone).map((r) => [r.id, [{ label: 'Reply on WhatsApp', external: true,
    href: `https://wa.me/${((d) => (d.length === 10 ? `91${d}` : d.replace(/^0+/, '')))(String(r.phone).replace(/\D/g, ''))}?text=${encodeURIComponent(`Hello ${r.name}, thank you for your enquiry to LUMARQ.`)}` }]]));
  return <RecordManager resourceKey="enquiries" rows={shaped} rowActions={actions} />;
}
