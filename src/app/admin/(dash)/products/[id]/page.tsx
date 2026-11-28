import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { productOptions } from '@/lib/admin/data';
import { ProductEditor } from './ProductEditor';
export const metadata = { title: 'Edit product' };
export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const admin = await requireAdmin();
  const db = admin.supabase;
  const { data: product } = await db.from('products').select('*, product_images(*), product_models(*), product_variants(*), product_specifications(*), product_files(*), product_colours(*), product_finishes(*), product_relations!product_relations_product_id_fkey(related_id,sort_order)').eq('id', id).maybeSingle();
  if (!product) notFound();
  const [{ data: categories }, { data: colours }, { data: finishes }, products] = await Promise.all([
    db.from('categories').select('id,name,parent_id').order('sort_order'), db.from('colours').select('*').order('sort_order'), db.from('finishes').select('*').order('sort_order'), productOptions(admin),
  ]);
  return <ProductEditor product={product} categories={categories || []} colours={colours || []} finishes={finishes || []} products={products.filter((p) => p.value !== id)} initialTab={tab} />;
}
