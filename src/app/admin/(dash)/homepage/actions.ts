'use server';
import { z } from 'zod';
import { assertAdmin } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { refreshSite } from '@/lib/admin/revalidate';
import { SECTION_TYPES, unflatten } from '@/lib/admin/sections';
import { zodFor } from '@/lib/admin/resources';
import type { ActionResult } from '../actions';

export async function saveSectionDraft(id: string, flat: Record<string, unknown>, title: string): Promise<ActionResult> {
  const admin = await assertAdmin();
  const { data: s } = await admin.supabase.from('homepage_sections').select('section_type,content').eq('id', z.uuid().parse(id)).single();
  if (!s) return { ok: false, error: 'Section not found.' };
  const fields = SECTION_TYPES[s.section_type].fields;
  // Validate each flattened field individually.
  const parsed = zodFor(fields).safeParse(flat);
  if (!parsed.success) { const i = parsed.error.issues[0]; return { ok: false, error: `${fields.find((f) => f.name === i.path[0])?.label}: ${i.message}` }; }
  const draft = unflatten(parsed.data as Record<string, unknown>);
  if (Array.isArray(draft.pillars)) draft.pillars = (draft.pillars as { title?: string }[]).filter((p) => p && p.title);
  const { error } = await admin.supabase.from('homepage_sections').update({ draft_content: draft, title: z.string().trim().min(1).max(80).parse(title) }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  await logActivity(admin, 'saved homepage draft', 'homepage', id);
  return { ok: true, message: 'Draft saved. Preview it, then publish.' };
}

export async function publishHomepage(): Promise<ActionResult> {
  const admin = await assertAdmin();
  const { data } = await admin.supabase.from('homepage_sections').select('id,draft_content').not('draft_content', 'is', null);
  for (const s of data || []) await admin.supabase.from('homepage_sections').update({ content: s.draft_content, draft_content: null }).eq('id', s.id);
  await logActivity(admin, 'published homepage', 'homepage', null, { sections: data?.length || 0 });
  refreshSite();
  return { ok: true, message: data?.length ? `Published ${data.length} section${data.length > 1 ? 's' : ''}.` : 'Nothing new to publish.' };
}

export async function discardDrafts(): Promise<ActionResult> {
  const admin = await assertAdmin();
  await admin.supabase.from('homepage_sections').update({ draft_content: null }).not('draft_content', 'is', null);
  return { ok: true, message: 'Unpublished changes discarded.' };
}

export async function toggleSection(id: string, enabled: boolean): Promise<ActionResult> {
  const admin = await assertAdmin();
  await admin.supabase.from('homepage_sections').update({ is_enabled: enabled }).eq('id', z.uuid().parse(id));
  await logActivity(admin, enabled ? 'showed section' : 'hid section', 'homepage', id);
  refreshSite();
  return { ok: true, message: enabled ? 'Section is visible.' : 'Section hidden.' };
}

export async function reorderSections(ids: string[]): Promise<ActionResult> {
  const admin = await assertAdmin();
  z.array(z.uuid()).parse(ids).forEach(() => {});
  for (let i = 0; i < ids.length; i++) await admin.supabase.from('homepage_sections').update({ sort_order: i + 1 }).eq('id', ids[i]);
  refreshSite();
  return { ok: true, message: 'Section order saved.' };
}

export async function addSection(type: string): Promise<ActionResult> {
  const admin = await assertAdmin();
  if (!SECTION_TYPES[type]) return { ok: false, error: 'Unknown section type.' };
  const { count } = await admin.supabase.from('homepage_sections').select('*', { count: 'exact', head: true });
  const { data, error } = await admin.supabase.from('homepage_sections').insert({ section_type: type, title: SECTION_TYPES[type].label, sort_order: (count ?? 0) + 1, is_enabled: false, content: {} }).select('id').single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id, message: 'Section added (hidden until you show it).' };
}

export async function deleteSection(id: string): Promise<ActionResult> {
  const admin = await assertAdmin();
  await admin.supabase.from('homepage_sections').delete().eq('id', z.uuid().parse(id));
  refreshSite();
  return { ok: true, message: 'Section deleted.' };
}
