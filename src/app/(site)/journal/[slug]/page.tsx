import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getArticle, getProductCardsByIds, getSettings } from '@/lib/data/public';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';
import { Prose } from '@/components/site/Prose';
import { ProductGrid } from '@/components/site/ProductCard';
import { formatDate } from '@/lib/format';
import { publicEnv } from '@/lib/env';

export const revalidate = 60;
// Build each page on its first visit, then serve it from cache (refreshed every 60 s and on every dashboard save).
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getArticle((await params).slug);
  if (!a) return {};
  return { title: a.seo_title || a.title, description: a.seo_description || a.excerpt || undefined, alternates: { canonical: `/journal/${a.slug}` },
    openGraph: { type: 'article', publishedTime: a.published_at || undefined, images: a.cover_url ? [a.cover_url] : undefined }, robots: a.is_demo ? { index: false } : undefined };
}
export default async function ArticlePage({ params }: Props) {
  const a = await getArticle((await params).slug);
  if (!a) notFound();
  const [related, settings] = await Promise.all([getProductCardsByIds(a.related_product_ids || []), getSettings()]);
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.excerpt || undefined, image: a.cover_url ? [a.cover_url] : undefined,
    datePublished: a.published_at || undefined, author: a.author ? { '@type': 'Person', name: a.author } : { '@type': 'Organization', name: settings.brand.name },
    publisher: { '@type': 'Organization', name: settings.brand.name }, mainEntityOfPage: `${publicEnv.siteUrl}/journal/${a.slug}` };
  return (
    <article className="pb-28 pt-32">
      <header className="mx-auto max-w-3xl px-5 text-center">
        <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Journal', href: '/journal' }, { name: a.title, href: `/journal/${a.slug}` }]} />
        <h1 className="mt-8 font-display text-[2.8rem] leading-[1.05] md:text-[4.4rem]">{a.title}</h1>
        <p className="mt-6 text-xs uppercase tracking-[0.16em] text-graphite">{[a.author, formatDate(a.published_at), a.reading_minutes && `${a.reading_minutes} min read`].filter(Boolean).join(' · ')}</p>
        {a.is_demo && <p className="mt-4 inline-block bg-champagne px-2 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em]">Demonstration article</p>}
      </header>
      {a.cover_url && <div className="relative mx-auto mt-14 aspect-[16/9] max-w-[1200px] overflow-hidden bg-linen md:mx-10 xl:mx-auto"><Image src={a.cover_url} alt="" fill priority sizes="(min-width:1200px) 1200px, 100vw" className="object-cover" /></div>}
      <div className="mx-auto mt-14 max-w-[68ch] px-5 text-[1.06rem]">
        {a.excerpt && <p className="mb-10 font-display text-2xl leading-snug">{a.excerpt}</p>}
        <Prose markdown={a.body} />
      </div>
      {related.length > 0 && (
        <section className="mx-auto mt-24 max-w-[1440px] px-5 md:px-10"><h2 className="font-display text-[2.4rem]">Lamps in this story</h2><div className="mt-10"><ProductGrid products={related} /></div></section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    </article>
  );
}
