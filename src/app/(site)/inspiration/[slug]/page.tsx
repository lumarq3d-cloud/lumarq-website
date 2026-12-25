import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getInspiration, getProductCardsByIds } from '@/lib/data/public';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';
import { ProductGrid } from '@/components/site/ProductCard';
export const revalidate = 60;
// Build each page on its first visit, then serve it from cache (refreshed every 60 s and on every dashboard save).
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getInspiration((await params).slug);
  return c ? { title: c.title, description: c.description || undefined, alternates: { canonical: `/inspiration/${c.slug}` } } : {};
}
export default async function InspirationDetail({ params }: Props) {
  const c = await getInspiration((await params).slug);
  if (!c || !c.is_enabled) notFound();
  const products = await getProductCardsByIds(c.product_ids);
  return (
    <div className="pb-28 pt-28">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10">
        <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Inspiration', href: '/inspiration' }, { name: c.title, href: `/inspiration/${c.slug}` }]} />
        <h1 className="mt-6 font-display text-[3.2rem] leading-none md:text-[5rem]">{c.title}</h1>
        {c.description && <p className="mt-4 max-w-xl text-graphite md:text-lg">{c.description}</p>}
      </div>
      {c.cover_url && <div className="relative mt-12 aspect-[21/9] w-full bg-linen"><Image src={c.cover_url} alt="" fill priority sizes="100vw" className="object-cover" /></div>}
      <div className="mx-auto mt-20 max-w-[1440px] px-5 md:px-10">
        <h2 className="eyebrow text-graphite">The pieces</h2>
        <div className="mt-8">{products.length ? <ProductGrid products={products} /> : <p className="text-graphite">Products will be added soon.</p>}</div>
      </div>
    </div>
  );
}
