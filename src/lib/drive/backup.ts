import 'server-only';
import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { serviceClient } from '@/lib/supabase/service';
import { decryptSecret } from '@/lib/security';
import { accessToken, Drive, FOLDER_TREE, PRODUCT_SUBFOLDERS } from './google';

// Tables included in the database export (system secrets such as Drive tokens are excluded).
export const EXPORT_TABLES = [
  'site_settings', 'categories', 'finishes', 'colours', 'products', 'product_images', 'product_models', 'product_colours', 'product_finishes',
  'product_variants', 'product_specifications', 'product_files', 'product_relations', 'media_assets', 'homepage_sections', 'website_pages',
  'journal_articles', 'inspiration_collections', 'navigation_items', 'whatsapp_contacts', 'enquiries', 'activity_logs', 'backup_records',
];

async function all(db: SupabaseClient, table: string) {
  const out: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select('*').range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function databaseExport(db: SupabaseClient = serviceClient()) {
  const tables: Record<string, unknown[]> = {};
  for (const t of EXPORT_TABLES) tables[t] = await all(db, t);
  return { format: 'lumarq-backup', version: 1, created_at: new Date().toISOString(), tables };
}

const csvCell = (v: unknown) => { const s = v == null ? '' : Array.isArray(v) ? v.join('; ') : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export async function catalogueExport(db: SupabaseClient = serviceClient()) {
  const { data: products } = await db.from('products').select('*, category:categories!products_category_id_fkey(name), subcategory:categories!products_subcategory_id_fkey(name), product_colours(colours(name)), product_finishes(finishes(name)), product_variants(variant_type,label), product_specifications(spec_group,label,value)').order('name');
  type P = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const rows = (products || []).map((p: P) => ({
    id: p.id, code: p.code, name: p.name, slug: p.slug, status: p.status, category: p.category?.name, subcategory: p.subcategory?.name, availability: p.availability,
    price: p.price, show_price: p.show_price, unit: p.dimension_unit, height: p.height, width: p.width, depth: p.depth, diameter: p.diameter, weight_kg: p.weight_kg, cable_length: p.cable_length,
    material: p.material_summary, installation: p.installation_type, colours: p.product_colours?.map((c: P) => c.colours?.name), finishes: p.product_finishes?.map((f: P) => f.finishes?.name),
    sizes: p.product_variants?.filter((v: P) => v.variant_type === 'size').map((v: P) => v.label),
    specifications: p.product_specifications?.map((s: P) => `${s.label}: ${s.value}`), short_description: p.short_description, is_demo: p.is_demo,
  }));
  const headers = Object.keys(rows[0] || { id: '' });
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell((r as Record<string, unknown>)[h])).join(','))].join('\n');
  return { json: rows, csv, products: (products || []) as P[] };
}

type Cursor = { folders?: Record<string, string>; files?: { bucket: string; path: string; dest: string; fp: string }[]; index?: number };
const CATEGORY_FOLDER: Record<string, string> = { 'pendant-lighting': 'Pendant-Lamps', 'wall-lighting': 'Wall-Lamps', 'ceiling-lighting': 'Ceiling-Lamps', 'table-lighting': 'Table-Lamps', 'floor-lighting': 'Floor-Lamps' };

async function listBucket(db: SupabaseClient, bucket: string, prefix: string): Promise<{ path: string; fp: string; mime: string }[]> {
  const out: { path: string; fp: string; mime: string }[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data } = await db.storage.from(bucket).list(prefix, { limit: 1000, offset });
    for (const it of data || []) {
      const p = prefix ? `${prefix}/${it.name}` : it.name;
      if (it.id === null) out.push(...(await listBucket(db, bucket, p)));
      else out.push({ path: p, fp: `${it.updated_at}:${(it.metadata as { size?: number })?.size ?? 0}`, mime: (it.metadata as { mimetype?: string })?.mimetype || 'application/octet-stream' });
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

type MapRow = { source_key: string; drive_file_id: string; fingerprint: string };
// What is already in Drive, loaded once per step: one query per file used up most of the cron job's time limit.
async function loadFileMap(db: SupabaseClient) {
  const out = new Map<string, MapRow>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('backup_file_map').select('source_key,drive_file_id,fingerprint').order('source_key').range(from, from + 999);
    if (error) throw new Error(`backup_file_map: ${error.message}`);
    for (const r of (data || []) as MapRow[]) out.set(r.source_key, r);
    if (!data || data.length < 1000) break;
  }
  return out;
}

// Runs one slice of a backup (≈40 s). Called repeatedly by the dashboard or the cron job until finished,
// so large media libraries never hit serverless time limits.
export async function runBackupStep(backupId: string, budgetMs = 40_000) {
  const db = serviceClient();
  const started = Date.now();
  const { data: rec } = await db.from('backup_records').select('*').eq('id', backupId).single();
  if (!rec || rec.status !== 'running') return rec;
  const { data: tok } = await db.from('integration_tokens').select('*').eq('provider', 'google_drive').maybeSingle();
  const fail = async (msg: string) => (await db.from('backup_records').update({ status: 'failed', error: msg, finished_at: new Date().toISOString() }).eq('id', backupId).select().single()).data;
  if (!tok) return fail('Google Drive is not connected.');
  try {
    const drive = new Drive(await accessToken(decryptSecret(tok.encrypted_refresh_token)));
    const cursor: Cursor = rec.cursor || {};
    const update = (patch: Record<string, unknown>) => db.from('backup_records').update(patch).eq('id', backupId);

    if (!rec.phase || rec.phase === 'folders') {
      const root = (tok.root_folder_id && (await drive.exists(tok.root_folder_id))) ? tok.root_folder_id : await drive.folder('LUMARQ');
      const folders: Record<string, string> = { root };
      for (const name of FOLDER_TREE) folders[name] = await drive.folder(name, root);
      for (const sub of PRODUCT_SUBFOLDERS) folders[`Products/${sub}`] = await drive.folder(sub, folders.Products);
      await db.from('integration_tokens').update({ root_folder_id: root, folder_ids: folders }).eq('provider', 'google_drive');
      cursor.folders = folders;
      await update({ phase: 'exports', cursor, drive_folder_id: root });
      rec.phase = 'exports';
    }
    const F = cursor.folders!;
    const fileMap = await loadFileMap(db);

    if (rec.phase === 'exports') {
      const ts = stamp();
      const dbx = await databaseExport(db);
      await drive.upload(`${ts}-database.json`, 'application/json', Buffer.from(JSON.stringify(dbx, null, 1)), F['Database-Backups']);
      const cat = await catalogueExport(db);
      await drive.upload(`${ts}-catalogue.csv`, 'text/csv', Buffer.from(cat.csv), F['Catalogue-Exports']);
      await drive.upload(`${ts}-catalogue.json`, 'application/json', Buffer.from(JSON.stringify(cat.json, null, 1)), F['Catalogue-Exports']);
      const content = Object.fromEntries(['site_settings', 'homepage_sections', 'website_pages', 'journal_articles', 'inspiration_collections', 'navigation_items', 'whatsapp_contacts'].map((t) => [t, dbx.tables[t]]));
      await drive.upload(`${ts}-website-content.json`, 'application/json', Buffer.from(JSON.stringify(content, null, 1)), F['Website-Backups']);
      // One specification record per product, filed by category.
      for (const p of cat.products) {
        const catSlug = (dbx.tables.categories as { id: string; slug: string }[]).find((c) => c.id === p.category_id)?.slug || '';
        const parent = F[`Products/${CATEGORY_FOLDER[catSlug]}`] || F.Products;
        const key = `spec:${p.id}`;
        const map = fileMap.get(key);
        const body = Buffer.from(JSON.stringify(p, null, 1));
        // Hash of the content, not updated_at: colours, sizes and specifications live in other tables.
        const fingerprint = createHash('sha256').update(body).digest('hex');
        if (map?.fingerprint === fingerprint) continue;
        const fid = await drive.upload(`${p.slug}.json`, 'application/json', body, parent, map?.drive_file_id && (await drive.exists(map.drive_file_id)) ? map.drive_file_id : null);
        await db.from('backup_file_map').upsert({ source_key: key, drive_file_id: fid, fingerprint });
      }
      // Build the list of storage files to copy.
      const { data: prods } = await db.from('products').select('id,slug');
      const slugOf = (id: string) => prods?.find((x) => x.id === id)?.slug || id;
      const files: Cursor['files'] = [];
      for (const f of await listBucket(db, 'private-originals', 'products')) {
        const [, pid] = f.path.split('/');
        files.push({ bucket: 'private-originals', path: f.path, fp: f.fp, dest: f.path.endsWith('.stl') ? 'Original-STL' : f.path.includes('/docs/') ? 'Product-Specifications' : 'Product-Photography' });
        void pid;
      }
      for (const f of await listBucket(db, 'public-media', 'models')) files.push({ bucket: 'public-media', path: f.path, fp: f.fp, dest: 'Optimised-3D-Models' });
      for (const f of await listBucket(db, 'public-media', 'products')) if (!f.path.endsWith('-thumb.webp')) files.push({ bucket: 'public-media', path: f.path, fp: f.fp, dest: f.path.includes('/docs/') ? 'Product-Specifications' : 'Product-Photography' });
      for (const prefix of ['library', 'categories', 'home', 'journal']) for (const f of await listBucket(db, 'public-media', prefix)) if (!f.path.endsWith('-thumb.webp')) files.push({ bucket: 'public-media', path: f.path, fp: f.fp, dest: 'Brand-Assets' });
      // Readable names: products/<id>/x.webp → <slug>__x.webp
      for (const f of files) { const m = f.path.match(/^(?:products|models)\/([0-9a-f-]{36})\//); if (m) f.dest += `|${slugOf(m[1])}`; }
      cursor.files = files; cursor.index = 0;
      await update({ phase: 'files', cursor, files_total: files.length });
      rec.phase = 'files';
    }

    if (rec.phase === 'files') {
      const files = cursor.files || [];
      let i = cursor.index || 0, done = rec.files_done || 0, bytes = Number(rec.bytes_done || 0);
      const sub: Record<string, string> = {};
      while (i < files.length && Date.now() - started < budgetMs) {
        const f = files[i];
        const key = `${f.bucket}/${f.path}`;
        const map = fileMap.get(key);
        const changed = !map || map.fingerprint !== f.fp;
        if (changed) {
          const { data: blob, error } = await db.storage.from(f.bucket).download(f.path);
          if (error || !blob) throw new Error(`Could not read ${f.path}: ${error?.message}`);
          const buf = Buffer.from(await blob.arrayBuffer());
          const [folder, slug] = f.dest.split('|');
          let parent = F[folder];
          if (slug) parent = sub[`${folder}/${slug}`] ||= await drive.folder(slug, F[folder]);
          const reuse = map?.drive_file_id && (await drive.exists(map.drive_file_id)) ? map.drive_file_id : null;
          const fid = await drive.upload(f.path.split('/').pop()!, blob.type || 'application/octet-stream', buf, parent, reuse);
          await db.from('backup_file_map').upsert({ source_key: key, drive_file_id: fid, fingerprint: f.fp });
          bytes += buf.length;
        }
        i++; done++;
        // Save progress after each copy, so a step cut off by the time limit resumes here instead of starting over.
        if (changed) { cursor.index = i; await update({ cursor, files_done: done, bytes_done: bytes }); }
      }
      cursor.index = i;
      const finished = i >= files.length;
      const { data } = await db.from('backup_records').update({ cursor: finished ? {} : cursor, files_done: done, bytes_done: bytes, ...(finished ? { status: 'completed', phase: 'done', finished_at: new Date().toISOString() } : {}) }).eq('id', backupId).select().single();
      return data;
    }
    return (await db.from('backup_records').select('*').eq('id', backupId).single()).data;
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function startBackup(trigger: 'manual' | 'scheduled', by: string) {
  const db = serviceClient();
  const { data: running } = await db.from('backup_records').select('id,started_at').eq('status', 'running').order('started_at', { ascending: false }).limit(1).maybeSingle();
  if (running && Date.now() - new Date(running.started_at).getTime() < 3 * 3600_000) return running.id as string;
  if (running) await db.from('backup_records').update({ status: 'failed', error: 'Timed out', finished_at: new Date().toISOString() }).eq('id', running.id);
  const { data } = await db.from('backup_records').insert({ trigger_kind: trigger, started_by: by, phase: 'folders' }).select('id').single();
  return data!.id as string;
}
