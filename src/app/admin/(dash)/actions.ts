'use server';
import { assertAdmin } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { refreshSite } from '@/lib/admin/revalidate';
import { RESOURCES, zodFor } from '@/lib/admin/resources';
import { readingMinutes } from '@/lib/markdown';
import { slugify } from '@/lib/format';
import { removeDemoContent } from '@/lib/demo';
import { serviceClient } from '@/lib/supabase/service';

export type ActionResult = { ok: true; id?: string; message?: string } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function friendly(msg: string) {
  if (/duplicate key.*slug/i.test(msg)) return 'That web address (slug) is already used. Choose another.';
  if (/duplicate key.*name/i.test(msg)) return 'That name is already used.';
  if (/duplicate key.*code/i.test(msg)) return 'That product code is already used.';
  if (/violates foreign key/i.test(msg)) return 'This item is still used elsewhere (for example a category with subcategories or products). Move those first.';
  if (/whatsapp_one_primary/.test(msg)) return 'Only one number can be primary.';
  return msg;
}

export async function saveResource(key: string, id: string | null, values: Record<string, unknown>): Promise<ActionResult> {
  const admin = await assertAdmin();
  const res = RESOURCES[key];
  if (!res) return { ok: false, error: 'Unknown section.' };
  if (id && !UUID.test(id)) return { ok: false, error: 'Invalid record.' };
  if (!id && res.canCreate === false) return { ok: false, error: 'Records here cannot be created by hand.' };
  const titleField = res.fields.find((f) => f.type === 'slug')?.slugFrom;
  if (titleField && !values.slug && typeof values[titleField] === 'string') values.slug = slugify(values[titleField] as string);
  const parsed = zodFor(res.fields).safeParse(values);
  if (!parsed.success) { const i = parsed.error.issues[0]; return { ok: false, error: `${res.fields.find((f) => f.name === i.path[0])?.label || String(i.path[0])}: ${i.message}` }; }
  const data: Record<string, unknown> = parsed.data;
  const db = admin.supabase;

  // Section-specific rules
  if (key === 'whatsapp') {
    data.country_code = String(data.country_code).replace(/\D/g, '');
    data.phone_number = String(data.phone_number).replace(/\D/g, '');
    if (!/^\d{1,4}$/.test(String(data.country_code)) || !/^\d{4,14}$/.test(String(data.phone_number))) return { ok: false, error: 'Enter the country code and phone number as digits only.' };
    if (data.is_primary) await db.from('whatsapp_contacts').update({ is_primary: false }).eq('is_primary', true).neq('id', id || '00000000-0000-0000-0000-000000000000');
  }
  if (key === 'journal') {
    data.reading_minutes = readingMinutes(String(data.body || ''));
    if (data.status === 'published' && !data.published_at) data.published_at = new Date().toISOString();
  }
  if (key === 'categories' && id && data.parent_id === id) return { ok: false, error: 'A category cannot be its own parent.' };
  if (key === 'pages' && !id) { data.title = data.draft_title; data.body = data.draft_body || ''; data.status = 'draft'; }

  const q = id ? db.from(res.table).update(data).eq('id', id).select('id').single() : db.from(res.table).insert(data).select('id').single();
  const { data: row, error } = await q;
  if (error) return { ok: false, error: friendly(error.message) };
  await logActivity(admin, id ? 'updated' : 'created', res.singular, row.id, { name: data.name || data.title || data.label || data.draft_title });
  refreshSite();
  return { ok: true, id: row.id, message: `${res.singular[0].toUpperCase()}${res.singular.slice(1)} saved.` };
}

export async function deleteResource(key: string, id: string): Promise<ActionResult> {
  const admin = await assertAdmin();
  const res = RESOURCES[key];
  if (!res || res.canDelete === false || !UUID.test(id)) return { ok: false, error: 'Cannot delete this item.' };
  const { error } = await admin.supabase.from(res.table).delete().eq('id', id);
  if (error) return { ok: false, error: friendly(error.message) };
  await logActivity(admin, 'deleted', res.singular, id);
  refreshSite();
  return { ok: true, message: 'Deleted.' };
}

export async function reorderResource(key: string, ids: string[]): Promise<ActionResult> {
  const admin = await assertAdmin();
  const res = RESOURCES[key];
  if (!res?.orderable || !ids.every((i) => UUID.test(i))) return { ok: false, error: 'Cannot reorder.' };
  for (let i = 0; i < ids.length; i++) await admin.supabase.from(res.table).update({ sort_order: i + 1 }).eq('id', ids[i]);
  await logActivity(admin, 'reordered', res.title);
  refreshSite();
  return { ok: true, message: 'Order saved.' };
}

export async function publishPage(id: string, publish: boolean): Promise<ActionResult> {
  const admin = await assertAdmin();
  const { data: page } = await admin.supabase.from('website_pages').select('*').eq('id', id).single();
  if (!page) return { ok: false, error: 'Page not found.' };
  const patch = publish
    ? { title: page.draft_title ?? page.title, body: page.draft_body ?? page.body, draft_title: null, draft_body: null, status: 'published' }
    : { status: 'draft' };
  const { error } = await admin.supabase.from('website_pages').update(patch).eq('id', id);
  if (error) return { ok: false, error: error.message };
  await logActivity(admin, publish ? 'published' : 'unpublished', 'page', id, { slug: page.slug });
  refreshSite();
  return { ok: true, message: publish ? 'Page published.' : 'Page hidden from the website.' };
}

export async function removeDemo(): Promise<ActionResult> {
  const admin = await assertAdmin();
  // Storage folder listing needs the service key; the admin check above authorises it.
  const result = await removeDemoContent(serviceClient());
  await logActivity(admin, 'removed demo content', 'catalogue', null, result);
  refreshSite();
  return { ok: true, message: `Removed ${result.products} demo products and ${result.files} demo files.` };
}
