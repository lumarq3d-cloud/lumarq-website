'use server';
import { assertAdmin } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { refreshSite } from '@/lib/admin/revalidate';
import { SETTINGS } from '@/lib/admin/settings';
import { zodFor } from '@/lib/admin/resources';
import type { ActionResult } from './actions';

export async function saveSettings(key: string, values: Record<string, unknown>): Promise<ActionResult> {
  const admin = await assertAdmin();
  const def = SETTINGS[key];
  if (!def) return { ok: false, error: 'Unknown settings.' };
  const parsed = zodFor(def.fields).safeParse(values);
  if (!parsed.success) { const i = parsed.error.issues[0]; return { ok: false, error: `${def.fields.find((f) => f.name === i.path[0])?.label}: ${i.message}` }; }
  if (key === 'seo' && parsed.data.title_template && !String(parsed.data.title_template).includes('%s')) return { ok: false, error: 'The title pattern must contain %s.' };
  if (key === 'seo' && parsed.data.google_analytics_id && !/^G-[A-Z0-9]+$/.test(String(parsed.data.google_analytics_id))) return { ok: false, error: 'Google Analytics IDs look like G-XXXXXXX.' };
  const { error } = await admin.supabase.from('site_settings').upsert({ key, value: parsed.data, is_public: true });
  if (error) return { ok: false, error: error.message };
  await logActivity(admin, 'updated settings', key);
  refreshSite();
  return { ok: true, message: `${def.title} saved.` };
}
