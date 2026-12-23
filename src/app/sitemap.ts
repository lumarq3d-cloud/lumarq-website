import type { MetadataRoute } from 'next';
import { getArticles, getCatalogue, getCategories, getInspirations, getPublishedPageSlugs } from '@/lib/data/public';
import { publicEnv } from '@/lib/env';

// Built on request: a cached sitemap stayed frozen at the last deployment and missed products added in the dashboard.
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.siteUrl;
  const [products, cats, articles, insp, pages] = await Promise.all([getCatalogue(), getCategories(), getArticles(500), getInspirations(), getPublishedPageSlugs()]);
  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/collections`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/architects`, changeFrequency: 'monthly', priority: 0.8 },
    ...cats.map((c) => ({ url: `${base}/collections/${c.slug}`, priority: 0.8 })),
    ...products.filter((p) => !p.is_demo).map((p) => ({ url: `${base}/products/${p.slug}`, lastModified: p.published_at || undefined, priority: 0.8 })),
    ...(articles.length ? [{ url: `${base}/journal`, priority: 0.6 }] : []),
    ...articles.filter((a) => !a.is_demo).map((a) => ({ url: `${base}/journal/${a.slug}`, lastModified: a.published_at || undefined, priority: 0.5 })),
    { url: `${base}/inspiration`, priority: 0.6 },
    ...insp.filter((i) => i.is_enabled).map((i) => ({ url: `${base}/inspiration/${i.slug}`, priority: 0.5 })),
    ...pages.map((s) => ({ url: `${base}/${s}`, priority: 0.4 })),
  ];
}
