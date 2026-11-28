import { requireAdmin } from '@/lib/auth';
import { rowsOf } from '@/lib/admin/data';
import { RecordManager, type RowAction } from '@/components/admin/RecordManager';
import { formatDisplayNumber, waLink } from '@/lib/whatsapp';
export const metadata = { title: 'WhatsApp Contacts' };
export default async function Page() {
  const admin = await requireAdmin();
  const rows = await rowsOf(admin, 'whatsapp_contacts');
  const types: Record<string, string> = { general: 'General', product: 'Product', international: 'International', custom: 'Custom' };
  const actions: Record<string, RowAction[]> = Object.fromEntries(rows.map((r) => [r.id, [{ label: 'Test link', href: waLink(r as never, 'Test message from the LUMARQ dashboard'), external: true }]]));
  const noneActive = !rows.some((r) => r.is_active);
  return (
    <>
      {noneActive && <p role="alert" className="mb-6 border border-[#7a2a2a] bg-white p-4 text-sm">No WhatsApp number is active, so WhatsApp buttons are hidden on the website.</p>}
      <RecordManager resourceKey="whatsapp" rows={rows.map((r) => ({ ...r, display: formatDisplayNumber(r as never), enquiry_label: types[String(r.enquiry_type)] }))}
        rowActions={actions} defaults={{ country_code: '91', enquiry_type: 'general', is_active: true }} />
    </>
  );
}
