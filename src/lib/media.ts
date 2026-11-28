// Image optimisation and 3D model processing shared by the dashboard and the seed scripts.
// Accepts any Supabase client: the dashboard passes the signed-in admin's client (so storage
// and row-level security still apply); scripts pass the service client.
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { convertStlToGlb, ModelConversionError, type ConvertOptions } from '@/lib/three/stl-to-glb';

export const PUBLIC_BUCKET = 'public-media';
export const PRIVATE_BUCKET = 'private-originals';

export const UPLOAD_RULES = {
  image: { mimes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'], maxBytes: 25 * 1024 * 1024, ext: ['jpg', 'jpeg', 'png', 'webp', 'avif'] },
  video: { mimes: ['video/mp4', 'video/webm'], maxBytes: 50 * 1024 * 1024, ext: ['mp4', 'webm'] },
  stl: { mimes: ['model/stl', 'application/sla', 'application/vnd.ms-pki.stl', 'application/octet-stream', ''], maxBytes: 100 * 1024 * 1024, ext: ['stl'] },
  glb: { mimes: ['model/gltf-binary', 'application/octet-stream', ''], maxBytes: 50 * 1024 * 1024, ext: ['glb'] },
  gltf: { mimes: ['model/gltf+json', 'application/json', 'application/octet-stream', ''], maxBytes: 50 * 1024 * 1024, ext: ['gltf'] },
  pdf: { mimes: ['application/pdf'], maxBytes: 25 * 1024 * 1024, ext: ['pdf'] },
} as const;
export type UploadKind = keyof typeof UPLOAD_RULES;

export function safeFileName(name: string) {
  const ext = (name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const base = name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'file';
  return `${base}.${ext}`;
}

export function publicUrl(db: SupabaseClient, path: string) {
  return db.storage.from(PUBLIC_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function download(db: SupabaseClient, bucket: string, path: string): Promise<Buffer> {
  const { data, error } = await db.storage.from(bucket).download(path);
  if (error || !data) throw new Error(`Could not read uploaded file: ${error?.message || 'not found'}`);
  return Buffer.from(await data.arrayBuffer());
}

async function upload(db: SupabaseClient, bucket: string, path: string, body: Buffer | Uint8Array, contentType: string) {
  const { error } = await db.storage.from(bucket).upload(path, body, { contentType, upsert: true, cacheControl: '31536000' });
  if (error) throw new Error(`Upload failed: ${error.message}`);
}

// Checks the real file signature, not just the name the browser reported.
export function sniffImage(buf: Buffer) {
  const h = buf.subarray(0, 12);
  if (h[0] === 0xff && h[1] === 0xd8) return 'jpeg';
  if (h.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (h.subarray(0, 4).toString() === 'RIFF' && h.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (h.subarray(4, 12).toString().startsWith('ftypavi')) return 'avif';
  return null;
}

export type OptimisedImage = { path: string; url: string; thumbPath: string; thumbUrl: string; width: number; height: number; bytes: number };

// Produces a web-optimised WebP (max 2400 px) and a 480 px thumbnail; strips metadata (incl. GPS).
export async function optimiseImage(db: SupabaseClient, input: Buffer, folder: string): Promise<OptimisedImage> {
  if (!sniffImage(input)) throw new Error('Unsupported image. Please upload JPG, PNG, WebP or AVIF.');
  const img = sharp(input, { failOn: 'error' }).rotate();
  const meta = await img.metadata();
  if (!meta.width || !meta.height) throw new Error('Could not read image dimensions.');
  const main = await img.clone().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const thumb = await img.clone().resize(480, 480, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
  const id = randomUUID();
  const path = `${folder}/${id}.webp`, thumbPath = `${folder}/${id}-thumb.webp`;
  await upload(db, PUBLIC_BUCKET, path, main.data, 'image/webp');
  await upload(db, PUBLIC_BUCKET, thumbPath, thumb, 'image/webp');
  const url = publicUrl(db, path), thumbUrl = publicUrl(db, thumbPath);
  await db.from('media_assets').insert({ bucket: PUBLIC_BUCKET, storage_path: path, url, thumb_url: thumbUrl, mime_type: 'image/webp', size_bytes: main.data.length, width: main.info.width, height: main.info.height, folder: folder.split('/')[0] });
  return { path, url, thumbPath, thumbUrl, width: main.info.width, height: main.info.height, bytes: main.data.length };
}

// Converts an uploaded STL (kept untouched in the private bucket) into a display GLB.
export async function processStlModel(db: SupabaseClient, originalModelId: string, opts: ConvertOptions = {}) {
  const { data: orig, error } = await db.from('product_models').select('*').eq('id', originalModelId).single();
  if (error || !orig) throw new Error('Model record not found.');
  if (orig.format !== 'stl') throw new Error('Only STL files need conversion.');
  await db.from('product_models').update({ status: 'processing', error: null }).eq('id', orig.id);
  try {
    const buf = await download(db, orig.bucket, orig.storage_path);
    const result = convertStlToGlb(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, opts);
    const path = `models/${orig.product_id}/${randomUUID()}.glb`;
    await upload(db, PUBLIC_BUCKET, path, result.glb, 'model/gltf-binary');
    // New display model becomes active; older display models are deactivated (kept for history).
    await db.from('product_models').update({ is_active: false }).eq('product_id', orig.product_id).eq('role', 'display');
    const { data: display, error: insErr } = await db.from('product_models').insert({
      product_id: orig.product_id, format: 'glb', role: 'display', bucket: PUBLIC_BUCKET, storage_path: path, url: publicUrl(db, path),
      file_name: (orig.file_name || 'model').replace(/\.stl$/i, '') + '.glb', size_bytes: result.glb.length, status: 'ready',
      triangle_count: result.stats.triangles, bbox: result.stats.bbox, source_model_id: orig.id, recolour_materials: ['lumarq_body'], is_active: true,
    }).select().single();
    if (insErr) throw new Error(insErr.message);
    await db.from('product_models').update({ status: 'ready', triangle_count: result.stats.sourceTriangles, bbox: result.stats.bbox }).eq('id', orig.id);
    return { display, stats: result.stats };
  } catch (e) {
    const message = e instanceof ModelConversionError ? e.message : `Conversion failed: ${(e as Error).message}`;
    await db.from('product_models').update({ status: 'failed', error: message }).eq('id', orig.id);
    throw new Error(message);
  }
}

// Validates an owner-supplied GLB (magic header) before it is published as the display model.
export function validateGlb(buf: Buffer) {
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) throw new Error('This is not a valid GLB file.');
  if (buf.readUInt32LE(4) !== 2) throw new Error('Only glTF 2.0 GLB files are supported.');
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as { materials?: { name?: string }[] };
  return { materialNames: (json.materials || []).map((m, i) => m.name || `material_${i}`) };
}
