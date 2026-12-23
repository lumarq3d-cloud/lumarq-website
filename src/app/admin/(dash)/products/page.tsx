import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { NewProductButton } from './NewProductButton';
import { AVAILABILITY_LABEL } from '@/lib/format';
export const metadata = { title: 'Products' };
type SP = Promise<{ q?: string; status?: string; category?: string }>;
export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  const admin = await requireAdmin();
  const { q = '', status = '', category = '' } = await searchParams;
  let query = admin.supabase.from('products').select('id,name,slug,code,status,availability,is_featured,is_new_arrival,is_demo,updated_at,category_id,product_images(thumb_url,url,is_main),product_models(role,status,is_active)').order('updated_at', { ascending: false }).limit(500);
  if (status === 'draft' || status === 'published') query = query.eq('status', status);
  if (/^[0-9a-f-]{36}$/.test(category)) query = query.or(`category_id.eq.${category},subcategory_id.eq.${category}`);
  if (q) query = query.or(`name.ilike.%${q.replace(/[%,()]/g, '')}%,code.ilike.%${q.replace(/[%,()]/g, '')}%`);
  const [{ data: products }, { data: cats }] = await Promise.all([query, admin.supabase.from('categories').select('id,name,parent_id').order('sort_order')]);
  // Each main category followed by its own subcategories (sort_order is shared, so the raw list mixes them).
  const top = cats?.filter((c) => !c.parent_id) ?? [];
  const catOptions = top.flatMap((t) => [t, ...(cats?.filter((c) => c.parent_id === t.id) ?? [])]);
  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div><h1 className="font-display text-4xl md:text-5xl">Products</h1><p className="mt-2 text-sm text-graphite">{products?.length ?? 0} products. Drafts are only visible to you.</p></div>
        <NewProductButton />
      </div>
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search name or code" aria-label="Search products" className="h-11 w-64 border border-stone bg-white px-3 text-sm" />
        <select name="status" defaultValue={status} aria-label="Status" className="h-11 border border-stone bg-white px-2 text-sm"><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></select>
        <select name="category" defaultValue={category} aria-label="Category" className="h-11 border border-stone bg-white px-2 text-sm"><option value="">All categories</option>{catOptions.map((c) => <option key={c.id} value={c.id}>{c.parent_id ? '↳ ' : ''}{c.name}</option>)}</select>
        <button className="h-11 border border-ink bg-ink px-4 text-xs font-semibold uppercase tracking-[0.12em] text-ivory">Filter</button>
        {(q || status || category) && <Link href="/admin/products" className="flex h-11 items-center px-2 text-sm underline">Clear</Link>}
      </form>
      {!products?.length ? <div className="border border-dashed border-stone bg-white p-10 text-center text-sm text-graphite">No products found.</div> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((p) => {
            const img = p.product_images?.find((i) => i.is_main) || p.product_images?.[0];
            const model = p.product_models?.find((m) => m.role === 'display' && m.is_active && m.status === 'ready');
            return (
              <li key={p.id}>
                <Link href={`/admin/products/${p.id}`} className="flex gap-4 border border-stone/60 bg-white p-3 hover:border-ink">
                  <span className="h-24 w-20 shrink-0 overflow-hidden bg-linen">{img && <img src={img.thumb_url || img.url} alt="" className="h-full w-full object-cover" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block text-xs text-graphite">{[p.code, cats?.find((c) => c.id === p.category_id)?.name].filter(Boolean).join(' · ') || 'No category'}</span>
                    <span className="mt-2 flex flex-wrap gap-1 text-[0.65rem] uppercase tracking-[0.08em]">
                      <span className={`px-1.5 py-0.5 ${p.status === 'published' ? 'bg-[#dfe9df]' : 'bg-stone/40'}`}>{p.status}</span>
                      <span className="bg-linen px-1.5 py-0.5">{p.product_images?.length ?? 0} photos</span>
                      <span className="bg-linen px-1.5 py-0.5">{model ? '3D ready' : 'No 3D'}</span>
                      {p.is_featured && <span className="bg-linen px-1.5 py-0.5">Signature</span>}
                      {p.is_demo && <span className="bg-champagne px-1.5 py-0.5">Demo</span>}
                    </span>
                    <span className="mt-1 block text-xs text-graphite">{AVAILABILITY_LABEL[p.availability]}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
