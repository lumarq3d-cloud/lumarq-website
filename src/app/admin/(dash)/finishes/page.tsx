import { requireAdmin } from '@/lib/auth';
import { rowsOf } from '@/lib/admin/data';
import { RecordManager } from '@/components/admin/RecordManager';
export const metadata = { title: 'Finishes' };
export default async function Page() {
  const admin = await requireAdmin();
  return <RecordManager resourceKey="finishes" rows={await rowsOf(admin, 'finishes')} defaults={{ is_enabled: true, finish_type: 'matte', roughness: 0.8, metalness: 0, clearcoat: 0 }} />;
}
