import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { getArticles, getCatalogue, getCategories, getColoursAndFinishes } from '@/lib/data/public';
import { applyFilters, buildFacets, parseFilters, type Params } from '@/lib/catalogue';
import { CatalogueControls } from '@/components/site/CatalogueControls';
import { ProductGrid } from '@/components/site/ProductCard';

export const metadata: Metadata = { title: 'Search', robots: { index: false } };
type Props = { searchParams: Promise<Params> };

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const f = parseFilters(sp);
  const [catalogue, cats, { colours, finishes }, articles] = await Promise.all([getCatalogue(), getCategories(), getColoursAndFinishes(), getArticles(50)]);
  const results = applyFilters(catalogue, f);
  const facets = buildFacets(catalogue, f, { subcategories: cats.filter((c) => c.parent_id), colours, finishes });
  const q = f.q.toLowerCase();
  const matchedCats = q ? cats.filter((c) => c.name.toLowerCase().includes(q)) : [];
  const matchedArticles = q ? articles.filter((a) => `${a.title} ${a.excerpt || ''}`.toLowerCase().includes(q)).slice(0, 4) : [];
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-28 pt-32 md:px-10">
      <h1 className="font-display text-[3.2rem] leading-none md:text-[4.5rem]">{f.q ? <>Results for “{f.q}”</> : 'Search'}</h1>
      {(matchedCats.length > 0 || matchedArticles.length > 0) && (
        <div className="mt-8 flex flex-wrap gap-2">
          {matchedCats.map((c) => <Link key={c.id} href={`/collections/${c.slug}`} className="border hairline px-3 py-2 text-xs uppercase tracking-[0.12em] hover:border-ink">Collection: {c.name}</Link>)}
          {matchedArticles.map((a) => <Link key={a.id} href={`/journal/${a.slug}`} className="border hairline px-3 py-2 text-xs uppercase tracking-[0.12em] hover:border-ink">Journal: {a.title}</Link>)}
        </div>
      )}
      <Suspense>
        <CatalogueControls facets={facets} total={results.length}>
          {results.length === 0 ? (
            <div className="py-24 text-center"><p className="font-display text-3xl">No lamps found.</p><p className="mt-3 text-graphite">Try a different word, or browse the <Link href="/collections" className="underline">collections</Link>.</p></div>
          ) : <ProductGrid products={results.slice(0, 48)} />}
        </CatalogueControls>
      </Suspense>
    </div>
  );
}
