// Removes every piece of demonstration content (products, articles, collections and their files).
import type { SupabaseClient } from '@supabase/supabase-js';
import { PRIVATE_BUCKET, PUBLIC_BUCKET } from '@/lib/media';

async function listAll(db: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
  const out: string[] = [];
  const { data } = await db.storage.from(bucket).list(prefix, { limit: 1000 });
  for (const item of data || []) {
    const p = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.id === null) out.push(...(await listAll(db, bucket, p))); else out.push(p);
  }
  return out;
}
async function removePrefix(db: SupabaseClient, bucket: string, prefix: string) {
  const files = await listAll(db, bucket, prefix);
  for (let i = 0; i < files.length; i += 100) await db.storage.from(bucket).remove(files.slice(i, i + 100));
  return files.length;
}

export async function removeDemoContent(db: SupabaseClient) {
  const { data: products } = await db.from('products').select('id').eq('is_demo', true);
  let files = 0;
  for (const p of products || []) {
    files += await removePrefix(db, PUBLIC_BUCKET, `models/${p.id}`);
    files += await removePrefix(db, PRIVATE_BUCKET, `products/${p.id}`);
  }
  files += await removePrefix(db, PUBLIC_BUCKET, 'demo');
  await db.from('products').delete().eq('is_demo', true);
  await db.from('journal_articles').delete().eq('is_demo', true);
  await db.from('inspiration_collections').delete().eq('is_demo', true);
  await db.from('media_assets').delete().like('storage_path', 'demo/%');
  await db.from('categories').update({ image_url: null }).like('image_url', '%/public-media/demo/%');
  const { data: sections } = await db.from('homepage_sections').select('id,content');
  for (const s of sections || []) {
    const content = { ...(s.content as Record<string, unknown>) };
    let changed = false;
    for (const k of ['image_url', 'mobile_image_url']) if (typeof content[k] === 'string' && (content[k] as string).includes('/public-media/demo/')) { content[k] = null; changed = true; }
    if (changed) await db.from('homepage_sections').update({ content }).eq('id', s.id);
  }
  return { products: products?.length || 0, files };
}
