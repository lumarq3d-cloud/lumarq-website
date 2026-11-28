import 'server-only';
import type { AdminContext } from '@/lib/auth';

export async function rowsOf(admin: AdminContext, table: string, order: { column: string; ascending: boolean } = { column: 'sort_order', ascending: true }) {
  const { data, error } = await admin.supabase.from(table).select('*').order(order.column, { ascending: order.ascending });
  if (error) throw new Error(error.message);
  return (data || []) as { id: string; [k: string]: any }[]; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export async function productOptions(admin: AdminContext) {
  const { data } = await admin.supabase.from('products').select('id,name,status').order('name');
  return (data || []).map((p) => ({ value: p.id, label: p.status === 'draft' ? `${p.name} (draft)` : p.name }));
}
