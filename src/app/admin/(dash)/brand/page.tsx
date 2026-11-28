import { requireAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data/public';
import { SettingsForm } from '@/components/admin/SettingsForm';
import { PageHeader } from '@/components/admin/ui';
export const metadata = { title: 'Brand Settings' };
export default async function Page() {
  const admin = await requireAdmin();
  const s = await getSettings(admin.supabase) as unknown as Record<string, Record<string, unknown>>;
  return (
    <div className="space-y-6">
      <PageHeader title="Brand Settings" intro="Your public business contact is WhatsApp only; the owner Gmail is never shown on the website." />
      {['brand', 'theme', 'social', 'footer', 'contact', 'catalogue'].map((k) => <SettingsForm key={k} settingKey={k} initial={s[k]} />)}
    </div>
  );
}
