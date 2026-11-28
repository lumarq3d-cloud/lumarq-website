import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getCatalogue, getCategoryBySlug, getColoursAndFinishes, getSettings } from '@/lib/data/public';
import { applyFilters, buildFacets, parseFilters, type Params } from '@/lib/catalogue';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';
import { CatalogueControls } from '@/components/site/CatalogueControls';
import { ProductGrid } from '@/components/site/ProductCard';
import { Pagination } from '@/components/site/Pagination';
import Link from 'next/link';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Params> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await getCategoryBySlug(slug);
  if (!found) return {};
  const c = found.category;
  return { title: c.seo_title || c.name, description: c.seo_description || c.description || undefined, alternates: { canonical: `/collections/${c.slug}` },
    openGraph: { images: c.image_url ? [c.image_url] : undefined } };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const found = await getCategoryBySlug(slug);
  if (!found) notFound();
  const { category, parent, children } = found;
  const sp = await searchParams;
  const [catalogue, { colours, finishes }, settings] = await Promise.all([getCatalogue(), getColoursAndFinishes(), getSettings()]);
  const scope = catalogue.filter((p) => p.category_id === category.id || p.subcategory_id === category.id);
  const f = parseFilters(sp);
  const results = applyFilters(scope, f);
  const facets = buildFacets(scope, f, { subcategories: children, colours, finishes });
  const per = settings.catalogue.products_per_page || 24;
  const pages = Math.max(1, Math.ceil(results.length / per));
  const page = Math.min(f.page, pages);
  const flatParams = Object.fromEntries(Object.entries(sp).filter(([, v]) => typeof v === 'string')) as Record<string, string>;

  const crumbs = [{ name: 'Home', href: '/' }, { name: 'Collections', href: '/collections' }];
  if (parent) crumbs.push({ name: parent.name, href: `/collections/${parent.slug}` });
  crumbs.push({ name: category.name, href: `/collections/${category.slug}` });

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-28 pt-32 md:px-10">
      <Breadcrumbs items={crumbs} />
      <div className="mt-6 grid gap-6 md:grid-cols-12 md:items-end">
        <h1 className="font-display text-[3.2rem] leading-none md:col-span-7 md:text-[5rem]">{category.name}</h1>
        {category.description && <p className="text-graphite md:col-span-5 md:text-lg">{category.description}</p>}
      </div>
      {children.length > 0 && (
        <ul className="mt-8 flex flex-wrap gap-2">
          {children.map((s) => <li key={s.id}><Link href={`/collections/${s.slug}`} className="inline-block border hairline px-3 py-2 text-xs uppercase tracking-[0.12em] hover:border-ink">{s.name}</Link></li>)}
        </ul>
      )}
      <Suspense>
        <CatalogueControls facets={facets} total={results.length}>
          {results.length === 0 ? (
            <div className="py-24 text-center">
              <p className="font-display text-3xl">No lamps match these filters.</p>
              <p className="mt-3 text-graphite">Try removing a filter, or ask us on WhatsApp about a custom piece.</p>
            </div>
          ) : <ProductGrid products={results.slice((page - 1) * per, page * per)} />}
          <Pagination page={page} pages={pages} basePath={`/collections/${category.slug}`} params={flatParams} />
        </CatalogueControls>
      </Suspense>
    </div>
  );
}
