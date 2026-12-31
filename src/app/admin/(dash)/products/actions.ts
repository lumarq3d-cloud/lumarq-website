'use server';
import { z } from 'zod';
import { assertAdmin } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { refreshSite } from '@/lib/admin/revalidate';
import { slugify } from '@/lib/format';
import { PRIVATE_BUCKET, PUBLIC_BUCKET, publicUrl } from '@/lib/media';
import type { ActionResult } from '../actions';

const id = z.uuid();
const num = z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().positive().max(1e6).nullable());
const txt = (max: number) => z.preprocess((v) => (v === '' || v == null ? null : v), z.string().trim().max(max).nullable());

const ProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(160),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers and hyphens').max(80),
  code: txt(40), short_description: txt(400), long_description: txt(20000),
  category_id: z.preprocess((v) => v || null, z.uuid().nullable()), subcategory_id: z.preprocess((v) => v || null, z.uuid().nullable()),
  tags: z.preprocess((v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : v), z.array(z.string().max(40)).max(30)),
  is_featured: z.boolean(), is_new_arrival: z.boolean(),
  availability: z.enum(['in_stock', 'made_to_order', 'limited', 'out_of_stock', 'discontinued']),
  price: z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().min(0).max(1e9).nullable()),
  price_currency: z.string().regex(/^[A-Z]{3}$/), show_price: z.boolean(),
  dimension_unit: z.enum(['mm', 'cm', 'in']), height: num, width: num, depth: num, diameter: num, weight_kg: num, cable_length: num,
  custom_dimensions: z.array(z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(80) })).max(20),
  installation_type: txt(80), material_summary: txt(160),
  enquiry_type: z.enum(['general', 'product', 'international', 'custom']),
  seo_title: txt(70), seo_description: txt(170),
});

function err(e: unknown): ActionResult {
  const m = (e as Error).message || String(e);
  if (/duplicate key.*slug/i.test(m)) return { ok: false, error: 'That web address (slug) is already used by another product.' };
  if (/duplicate key.*code/i.test(m)) return { ok: false, error: 'That product code is already used.' };
  return { ok: false, error: m };
}

export async function createProduct(name: string): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    const clean = z.string().trim().min(1).max(160).parse(name);
    let slug = slugify(clean) || 'product';
    const { data: exists } = await admin.supabase.from('products').select('id').eq('slug', slug).maybeSingle();
    if (exists) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await admin.supabase.from('products').insert({ name: clean, slug, status: 'draft', model_settings: { environment: 'warm' } }).select('id').single();
    if (error) throw error;
    // New products offer the default colour and finish until the owner chooses others.
    await logActivity(admin, 'created', 'product', data.id, { name: clean });
    return { ok: true, id: data.id, message: 'Product created as a draft.' };
  } catch (e) { return err(e); }
}

export async function saveProduct(productId: string, values: unknown): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(productId);
    const parsed = ProductSchema.safeParse(values);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
    const { error } = await admin.supabase.from('products').update(parsed.data).eq('id', productId);
    if (error) throw error;
    await logActivity(admin, 'updated', 'product', productId, { name: parsed.data.name });
    refreshSite();
    return { ok: true, message: 'Product saved.' };
  } catch (e) { return err(e); }
}

export async function setProductStatus(productId: string, status: 'draft' | 'published'): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(productId);
    if (status === 'published') {
      const { data: p } = await admin.supabase.from('products').select('name,slug,category_id').eq('id', productId).single();
      if (!p?.name || !p.slug) return { ok: false, error: 'Add a name and web address before publishing.' };
      if (!p.category_id) return { ok: false, error: 'Choose a category before publishing, so customers can find the product.' };
    }
    const { error } = await admin.supabase.from('products').update({ status }).eq('id', productId);
    if (error) throw error;
    await logActivity(admin, status === 'published' ? 'published' : 'unpublished', 'product', productId);
    refreshSite();
    return { ok: true, message: status === 'published' ? 'Published — the product is live.' : 'Moved back to draft.' };
  } catch (e) { return err(e); }
}

export async function deleteProduct(productId: string): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(productId);
    const db = admin.supabase;
    const { data: imgs } = await db.from('product_images').select('storage_path').eq('product_id', productId);
    const { data: models } = await db.from('product_models').select('bucket,storage_path').eq('product_id', productId);
    const { data: files } = await db.from('product_files').select('bucket,storage_path').eq('product_id', productId);
    const pub = [...(imgs || []).flatMap((i) => [i.storage_path, i.storage_path.replace(/\.webp$/, '-thumb.webp')]), ...[...(models || []), ...(files || [])].filter((m) => m.bucket === PUBLIC_BUCKET).map((m) => m.storage_path)];
    const priv = [...(models || []), ...(files || [])].filter((m) => m.bucket === PRIVATE_BUCKET).map((m) => m.storage_path);
    const { error } = await db.from('products').delete().eq('id', productId);
    if (error) throw error;
    if (pub.length) await db.storage.from(PUBLIC_BUCKET).remove(pub);
    if (priv.length) await db.storage.from(PRIVATE_BUCKET).remove(priv);
    await logActivity(admin, 'deleted', 'product', productId);
    refreshSite();
    return { ok: true, message: 'Product deleted.' };
  } catch (e) { return err(e); }
}

const ImageEdit = z.array(z.object({ id: z.uuid(), alt: txt(200), caption: txt(300), colour_id: z.preprocess((v) => v || null, z.uuid().nullable()), is_main: z.boolean() })).max(60);
export async function saveImages(productId: string, images: unknown): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(productId);
    const list = ImageEdit.parse(images);
    const db = admin.supabase;
    await db.from('product_images').update({ is_main: false }).eq('product_id', productId);
    const main = list.find((i) => i.is_main)?.id ?? list[0]?.id;
    for (let i = 0; i < list.length; i++) {
      const im = list[i];
      const { error } = await db.from('product_images').update({ alt: im.alt, caption: im.caption, colour_id: im.colour_id, sort_order: i, is_main: im.id === main }).eq('id', im.id).eq('product_id', productId);
      if (error) throw error;
    }
    await logActivity(admin, 'updated photographs', 'product', productId);
    refreshSite();
    return { ok: true, message: 'Photographs saved.' };
  } catch (e) { return err(e); }
}

export async function deleteImage(imageId: string): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(imageId);
    const { data: img } = await admin.supabase.from('product_images').select('*').eq('id', imageId).single();
    if (!img) return { ok: false, error: 'Not found.' };
    await admin.supabase.from('product_images').delete().eq('id', imageId);
    await admin.supabase.storage.from(PUBLIC_BUCKET).remove([img.storage_path, img.storage_path.replace(/\.webp$/, '-thumb.webp')]);
    if (img.is_main) {
      const { data: next } = await admin.supabase.from('product_images').select('id').eq('product_id', img.product_id).order('sort_order').limit(1).maybeSingle();
      if (next) await admin.supabase.from('product_images').update({ is_main: true }).eq('id', next.id);
    }
    await logActivity(admin, 'deleted photograph', 'product', img.product_id);
    refreshSite();
    return { ok: true, message: 'Photograph deleted.' };
  } catch (e) { return err(e); }
}

const Assign = z.array(z.object({ id: z.uuid(), is_default: z.boolean() })).max(100);
export async function saveColoursAndFinishes(productId: string, colours: unknown, finishes: unknown): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(productId);
    const c = Assign.parse(colours), f = Assign.parse(finishes);
    const db = admin.supabase;
    const fixDefault = (l: { id: string; is_default: boolean }[]) => { const d = l.find((x) => x.is_default)?.id ?? l[0]?.id; return l.map((x) => ({ ...x, is_default: x.id === d })); };
    await db.from('product_colours').delete().eq('product_id', productId);
    await db.from('product_finishes').delete().eq('product_id', productId);
    if (c.length) { const { error } = await db.from('product_colours').insert(fixDefault(c).map((x, i) => ({ product_id: productId, colour_id: x.id, is_default: x.is_default, sort_order: i }))); if (error) throw error; }
    if (f.length) { const { error } = await db.from('product_finishes').insert(fixDefault(f).map((x, i) => ({ product_id: productId, finish_id: x.id, is_default: x.is_default, sort_order: i }))); if (error) throw error; }
    await logActivity(admin, 'updated colours and finishes', 'product', productId, { colours: c.length, finishes: f.length });
    refreshSite();
    return { ok: true, message: `Saved ${c.length} colour${c.length === 1 ? '' : 's'} and ${f.length} finish${f.length === 1 ? '' : 'es'}.` };
  } catch (e) { return err(e); }
}

const Variant = z.object({
  variant_type: z.enum(['size', 'material', 'cable_length', 'installation']), label: z.string().trim().min(1, 'Every option needs a label').max(80),
  details: txt(200), height: num, width: num, diameter: num, is_default: z.boolean(),
});
export async function saveVariants(productId: string, variants: unknown): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(productId);
    const parsed = z.array(Variant).max(60).safeParse(variants);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
    const list = parsed.data;
    for (const t of ['size', 'material', 'cable_length', 'installation'] as const) {
      const ofType = list.filter((v) => v.variant_type === t);
      if (ofType.length && !ofType.some((v) => v.is_default)) ofType[0].is_default = true;
      ofType.filter((v) => v.is_default).slice(1).forEach((v) => (v.is_default = false));
    }
    await admin.supabase.from('product_variants').delete().eq('product_id', productId);
    if (list.length) { const { error } = await admin.supabase.from('product_variants').insert(list.map((v, i) => ({ ...v, product_id: productId, sort_order: i }))); if (error) throw error; }
    await logActivity(admin, 'updated options', 'product', productId);
    refreshSite();
    return { ok: true, message: 'Options saved.' };
  } catch (e) { return err(e); }
}

const Spec = z.object({ spec_group: z.enum(['materials', 'finish', 'technical', 'installation', 'care']), label: z.string().trim().min(1, 'Every specification needs a label').max(80), value: z.string().trim().max(500) });
export async function saveSpecs(productId: string, specs: unknown): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(productId);
    const parsed = z.array(Spec).max(100).safeParse(specs);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
    await admin.supabase.from('product_specifications').delete().eq('product_id', productId);
    const rows = parsed.data.filter((s) => s.value).map((s, i) => ({ ...s, product_id: productId, sort_order: i }));
    if (rows.length) { const { error } = await admin.supabase.from('product_specifications').insert(rows); if (error) throw error; }
    await logActivity(admin, 'updated specifications', 'product', productId);
    refreshSite();
    return { ok: true, message: 'Specifications saved. Empty values are hidden from customers.' };
  } catch (e) { return err(e); }
}

const Settings = z.object({
  scale: z.coerce.number().positive().max(100).optional(), rotation: z.tuple([z.coerce.number(), z.coerce.number(), z.coerce.number()]).optional(),
  camera: z.tuple([z.coerce.number(), z.coerce.number(), z.coerce.number()]).optional(),
  minDistance: z.coerce.number().min(0).max(100).optional(), maxDistance: z.coerce.number().min(0).max(100).optional(),
  minPolarAngle: z.coerce.number().min(0).max(180).optional(), maxPolarAngle: z.coerce.number().min(0).max(180).optional(),
  environment: z.enum(['studio', 'warm', 'night']).optional(), background: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(), autoRotate: z.boolean().optional(),
  room: z.enum(['auto', 'pendant', 'table', 'floor', 'wall', 'light', 'off']).optional(), glow: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
});
export async function saveModelSettings(productId: string, settings: unknown, displayModelId: string | null, recolour: string[]): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(productId);
    const parsed = Settings.safeParse(settings);
    if (!parsed.success) return { ok: false, error: `3D settings: ${parsed.error.issues[0].path.join('.')} ${parsed.error.issues[0].message}` };
    await admin.supabase.from('products').update({ model_settings: parsed.data }).eq('id', productId);
    if (displayModelId) await admin.supabase.from('product_models').update({ recolour_materials: z.array(z.string().max(80)).max(50).parse(recolour) }).eq('id', id.parse(displayModelId)).eq('product_id', productId);
    await logActivity(admin, 'updated 3D settings', 'product', productId);
    refreshSite();
    return { ok: true, message: '3D settings saved.' };
  } catch (e) { return err(e); }
}

export async function deleteModel(modelId: string): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(modelId);
    const { data: m } = await admin.supabase.from('product_models').select('*').eq('id', modelId).single();
    if (!m) return { ok: false, error: 'Not found.' };
    const { data: children } = await admin.supabase.from('product_models').select('*').eq('source_model_id', modelId);
    for (const x of [m, ...(children || [])]) await admin.supabase.storage.from(x.bucket).remove([x.storage_path]);
    await admin.supabase.from('product_models').delete().in('id', [m.id, ...(children || []).map((c) => c.id)]);
    await logActivity(admin, 'deleted 3D model', 'product', m.product_id);
    refreshSite();
    return { ok: true, message: '3D model removed.' };
  } catch (e) { return err(e); }
}

export async function activateModel(modelId: string): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    const { data: m } = await admin.supabase.from('product_models').select('product_id,role').eq('id', id.parse(modelId)).single();
    if (!m || m.role !== 'display') return { ok: false, error: 'Not a display model.' };
    await admin.supabase.from('product_models').update({ is_active: false }).eq('product_id', m.product_id).eq('role', 'display');
    await admin.supabase.from('product_models').update({ is_active: true }).eq('id', modelId);
    refreshSite();
    return { ok: true, message: 'This model is now shown to customers.' };
  } catch (e) { return err(e); }
}

export async function setFilePublic(fileId: string, isPublic: boolean): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    const db = admin.supabase;
    const { data: f } = await db.from('product_files').select('*').eq('id', id.parse(fileId)).single();
    if (!f) return { ok: false, error: 'Not found.' };
    if (f.is_public === isPublic) return { ok: true };
    const from = isPublic ? PRIVATE_BUCKET : PUBLIC_BUCKET, to = isPublic ? PUBLIC_BUCKET : PRIVATE_BUCKET;
    const { data: blob, error: dErr } = await db.storage.from(from).download(f.storage_path);
    if (dErr || !blob) throw new Error(dErr?.message || 'Could not read file');
    const { error: uErr } = await db.storage.from(to).upload(f.storage_path, blob, { contentType: 'application/pdf', upsert: true });
    if (uErr) throw uErr;
    await db.storage.from(from).remove([f.storage_path]);
    await db.from('product_files').update({ is_public: isPublic, bucket: to, url: isPublic ? publicUrl(db, f.storage_path) : null }).eq('id', fileId);
    refreshSite();
    return { ok: true, message: isPublic ? 'Document is now downloadable by customers.' : 'Document is now private.' };
  } catch (e) { return err(e); }
}

export async function deleteFile(fileId: string): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    const { data: f } = await admin.supabase.from('product_files').select('*').eq('id', id.parse(fileId)).single();
    if (!f) return { ok: false, error: 'Not found.' };
    await admin.supabase.storage.from(f.bucket).remove([f.storage_path]);
    await admin.supabase.from('product_files').delete().eq('id', fileId);
    refreshSite();
    return { ok: true, message: 'Document deleted.' };
  } catch (e) { return err(e); }
}

export async function saveRelated(productId: string, ids: string[]): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    id.parse(productId);
    const list = z.array(z.uuid()).max(12).parse(ids).filter((x) => x !== productId);
    await admin.supabase.from('product_relations').delete().eq('product_id', productId);
    if (list.length) await admin.supabase.from('product_relations').insert(list.map((r, i) => ({ product_id: productId, related_id: r, sort_order: i })));
    refreshSite();
    return { ok: true, message: 'Related products saved.' };
  } catch (e) { return err(e); }
}
