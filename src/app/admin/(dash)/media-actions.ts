'use server';
import { assertAdmin } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { refreshSite } from '@/lib/admin/revalidate';
import { download, optimiseImage, PRIVATE_BUCKET, processStlModel, PUBLIC_BUCKET, publicUrl, validateGlb, UPLOAD_RULES } from '@/lib/media';
import type { ActionResult } from './actions';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UPLOAD_PATH = /^uploads\/[0-9a-f-]{36}\/[a-z0-9-]+\.[a-z0-9]+$/;
const FOLDER = /^[a-z0-9-]+(\/[a-z0-9-]+)*$/;

async function takeUpload(admin: Awaited<ReturnType<typeof assertAdmin>>, path: string, maxBytes: number) {
  if (!UPLOAD_PATH.test(path)) throw new Error('Invalid upload.');
  const buf = await download(admin.supabase, PRIVATE_BUCKET, path);
  if (buf.length > maxBytes) throw new Error(`File is larger than ${Math.round(maxBytes / 1048576)} MB.`);
  return buf;
}

// General image (media library, category, homepage, journal): original stays private, optimised copy is public.
export async function ingestImage(path: string, folder = 'library'): Promise<ActionResult & { url?: string }> {
  try {
    const admin = await assertAdmin();
    if (!FOLDER.test(folder)) throw new Error('Invalid folder.');
    const buf = await takeUpload(admin, path, UPLOAD_RULES.image.maxBytes);
    const img = await optimiseImage(admin.supabase, buf, folder);
    await logActivity(admin, 'uploaded image', 'media', img.path);
    return { ok: true, url: img.url, message: 'Image uploaded and optimised.' };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function addProductImages(productId: string, paths: string[]): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    if (!UUID.test(productId)) throw new Error('Invalid product.');
    const db = admin.supabase;
    const { count } = await db.from('product_images').select('*', { count: 'exact', head: true }).eq('product_id', productId);
    if ((count ?? 0) + paths.length > 30) throw new Error('A product can have up to 30 photographs and videos.');
    const { data: name } = await db.from('products').select('name').eq('id', productId).single();
    let order = count ?? 0;
    const errors: string[] = [];
    for (const p of paths) {
      try {
        const isVideo = /\.(mp4|webm)$/.test(p);
        if (isVideo) {
          const buf = await takeUpload(admin, p, UPLOAD_RULES.video.maxBytes);
          const dest = `products/${productId}/${p.split('/')[1]}.${p.split('.').pop()}`;
          const { error } = await db.storage.from(PUBLIC_BUCKET).upload(dest, buf, { contentType: p.endsWith('webm') ? 'video/webm' : 'video/mp4', upsert: true });
          if (error) throw new Error(error.message);
          await db.from('product_images').insert({ product_id: productId, media_type: 'video', storage_path: dest, url: publicUrl(db, dest), alt: name?.name, sort_order: order++ });
        } else {
          const buf = await takeUpload(admin, p, UPLOAD_RULES.image.maxBytes);
          const img = await optimiseImage(db, buf, `products/${productId}`);
          await db.from('product_images').insert({ product_id: productId, storage_path: img.path, url: img.url, thumb_url: img.thumbUrl, width: img.width, height: img.height, alt: name?.name, sort_order: order, is_main: order === 0 });
          order++;
        }
      } catch (e) { errors.push((e as Error).message); }
    }
    await logActivity(admin, 'added photographs', 'product', productId, { count: paths.length - errors.length });
    refreshSite();
    if (errors.length) return { ok: false, error: `${paths.length - errors.length} of ${paths.length} uploaded. ${errors[0]}` };
    return { ok: true, message: `${paths.length} file${paths.length > 1 ? 's' : ''} added.` };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

// STL → private original + converted GLB. GLB/GLTF → validated, original kept private, copy published.
export async function addProductModel(productId: string, path: string, opts: { upAxis?: 'z' | 'y'; unit?: 'mm' | 'cm' | 'm' | 'in' } = {}): Promise<ActionResult & { stats?: unknown }> {
  try {
    const admin = await assertAdmin();
    if (!UUID.test(productId)) throw new Error('Invalid product.');
    const db = admin.supabase;
    const ext = path.split('.').pop();
    const fileName = path.split('/').pop()!;
    if (ext === 'stl') {
      const buf = await takeUpload(admin, path, UPLOAD_RULES.stl.maxBytes);
      const dest = `products/${productId}/${fileName}`;
      const { error: mvErr } = await db.storage.from(PRIVATE_BUCKET).move(path, dest);
      if (mvErr) throw new Error(mvErr.message);
      const { data: orig, error } = await db.from('product_models').insert({ product_id: productId, format: 'stl', role: 'original', bucket: PRIVATE_BUCKET, storage_path: dest, file_name: fileName, size_bytes: buf.length }).select().single();
      if (error) throw new Error(error.message);
      const result = await processStlModel(db, orig.id, { upAxis: opts.upAxis || 'z', unit: opts.unit || 'mm' });
      await logActivity(admin, 'converted STL to GLB', 'product', productId, { triangles: result.stats.triangles });
      refreshSite();
      return { ok: true, stats: result.stats, message: `Converted: ${result.stats.triangles.toLocaleString()} triangles, ${result.stats.bbox.size.map((n) => Math.round(n)).join(' × ')} ${result.stats.unit}.` };
    }
    if (ext === 'glb') {
      const buf = await takeUpload(admin, path, UPLOAD_RULES.glb.maxBytes);
      const { materialNames } = validateGlb(buf);
      // Colours apply to the shade when the file names one, otherwise to its first material (never the bulb or cable if avoidable).
      const body = materialNames.find((n) => /shade|body/i.test(n)) ?? materialNames.find((n) => !/bulb|cable|cord|wire/i.test(n)) ?? materialNames[0];
      const dest = `products/${productId}/${fileName}`;
      await db.storage.from(PRIVATE_BUCKET).move(path, dest);
      const { data: orig } = await db.from('product_models').insert({ product_id: productId, format: 'glb', role: 'original', bucket: PRIVATE_BUCKET, storage_path: dest, file_name: fileName, size_bytes: buf.length, status: 'ready' }).select().single();
      const pub = `models/${productId}/${fileName}`;
      const { error } = await db.storage.from(PUBLIC_BUCKET).upload(pub, buf, { contentType: 'model/gltf-binary', upsert: true });
      if (error) throw new Error(error.message);
      await db.from('product_models').update({ is_active: false }).eq('product_id', productId).eq('role', 'display');
      await db.from('product_models').insert({ product_id: productId, format: 'glb', role: 'display', bucket: PUBLIC_BUCKET, storage_path: pub, url: publicUrl(db, pub), file_name: fileName, size_bytes: buf.length, status: 'ready', source_model_id: orig?.id, recolour_materials: body ? [body] : [] });
      refreshSite();
      return { ok: true, message: `GLB added. Materials found: ${materialNames.join(', ') || 'none'}. Colours apply to: ${body || 'the whole lamp'}. You can change this in 3D settings.` };
    }
    throw new Error('Upload an STL or GLB file. (For GLTF with separate files, export as a single GLB.)');
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function reconvertModel(originalId: string, opts: { upAxis?: 'z' | 'y'; unit?: 'mm' | 'cm' | 'm' | 'in' }): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    if (!UUID.test(originalId)) throw new Error('Invalid model.');
    const r = await processStlModel(admin.supabase, originalId, opts);
    await logActivity(admin, 're-converted STL', 'model', originalId);
    refreshSite();
    return { ok: true, message: `Re-converted: ${r.stats.triangles.toLocaleString()} triangles.` };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

// Signed, short-lived link so the owner can download a private original (never public).
export async function originalDownloadUrl(modelId: string): Promise<ActionResult & { url?: string }> {
  const admin = await assertAdmin();
  const { data: m } = await admin.supabase.from('product_models').select('bucket,storage_path,file_name').eq('id', modelId).single();
  if (!m) return { ok: false, error: 'Not found.' };
  const { data, error } = await admin.supabase.storage.from(m.bucket).createSignedUrl(m.storage_path, 300, { download: m.file_name || true });
  if (error) return { ok: false, error: error.message };
  return { ok: true, url: data.signedUrl };
}

export async function addProductFile(productId: string, path: string, label: string, isPublic: boolean): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    if (!UUID.test(productId)) throw new Error('Invalid product.');
    const buf = await takeUpload(admin, path, UPLOAD_RULES.pdf.maxBytes);
    if (buf.subarray(0, 5).toString() !== '%PDF-') throw new Error('Only PDF documents are supported.');
    const db = admin.supabase;
    const name = path.split('/').pop()!;
    let bucket = PRIVATE_BUCKET, storage = `products/${productId}/docs/${name}`, url: string | null = null;
    if (isPublic) {
      bucket = PUBLIC_BUCKET; storage = `products/${productId}/docs/${name}`;
      const { error } = await db.storage.from(PUBLIC_BUCKET).upload(storage, buf, { contentType: 'application/pdf', upsert: true });
      if (error) throw new Error(error.message);
      url = publicUrl(db, storage);
      await db.storage.from(PRIVATE_BUCKET).remove([path]);
    } else {
      await db.storage.from(PRIVATE_BUCKET).move(path, storage);
    }
    await db.from('product_files').insert({ product_id: productId, label: label.slice(0, 120) || name, file_kind: 'pdf', bucket, storage_path: storage, url, size_bytes: buf.length, is_public: isPublic });
    refreshSite();
    return { ok: true, message: 'Document added.' };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function updateMediaAlt(id: string, alt: string): Promise<ActionResult> {
  const admin = await assertAdmin();
  if (!UUID.test(id)) return { ok: false, error: 'Invalid item.' };
  await admin.supabase.from('media_assets').update({ alt: alt.slice(0, 200) }).eq('id', id);
  return { ok: true, message: 'Saved.' };
}

export async function deleteMedia(id: string): Promise<ActionResult> {
  const admin = await assertAdmin();
  if (!UUID.test(id)) return { ok: false, error: 'Invalid item.' };
  const { data: m } = await admin.supabase.from('media_assets').select('*').eq('id', id).single();
  if (!m) return { ok: false, error: 'Not found.' };
  const { count } = await admin.supabase.from('product_images').select('*', { count: 'exact', head: true }).eq('storage_path', m.storage_path);
  if ((count ?? 0) > 0) return { ok: false, error: 'This image is a product photograph. Delete it from the product instead.' };
  await admin.supabase.storage.from(m.bucket).remove([m.storage_path, m.storage_path.replace(/\.webp$/, '-thumb.webp')]);
  await admin.supabase.from('media_assets').delete().eq('id', id);
  await logActivity(admin, 'deleted media', 'media', m.storage_path);
  refreshSite();
  return { ok: true, message: 'Deleted.' };
}

export async function addVideo(path: string): Promise<ActionResult & { url?: string }> {
  try {
    const admin = await assertAdmin();
    const buf = await takeUpload(admin, path, UPLOAD_RULES.video.maxBytes);
    const dest = `library/videos/${path.split('/')[1]}.${path.split('.').pop()}`;
    const { error } = await admin.supabase.storage.from(PUBLIC_BUCKET).upload(dest, buf, { contentType: dest.endsWith('webm') ? 'video/webm' : 'video/mp4', upsert: true });
    if (error) throw new Error(error.message);
    const url = publicUrl(admin.supabase, dest);
    await admin.supabase.from('media_assets').insert({ bucket: PUBLIC_BUCKET, storage_path: dest, url, mime_type: 'video/mp4', size_bytes: buf.length, folder: 'library' });
    return { ok: true, url, message: 'Video uploaded.' };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}
