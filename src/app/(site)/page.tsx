import type { Metadata } from 'next';
import { HomeSection } from '@/components/site/HomeSections';
import { getArticles, getCatalogue, getCategories, getHomepageSections, getInspirations, getSettings, getWhatsAppContacts } from '@/lib/data/public';
import { pickContact } from '@/lib/whatsapp';
import { publicEnv } from '@/lib/env';

export const revalidate = 60;
export const metadata: Metadata = { alternates: { canonical: '/' } };

export default async function HomePage() {
  const [sections, catalogue, categories, articles, inspirations, contacts, settings] = await Promise.all([
    getHomepageSections(), getCatalogue(), getCategories(), getArticles(6), getInspirations(), getWhatsAppContacts(), getSettings(),
  ]);
  const enabled = sections.filter((s) => s.is_enabled);
  const ctx = { catalogue, categories, articles, inspirations: inspirations.filter((i) => i.is_enabled), contact: pickContact(contacts, 'general'), brandName: settings.brand.name };
  const org = { '@context': 'https://schema.org', '@type': 'Organization', name: settings.brand.name, slogan: settings.brand.tagline, url: publicEnv.siteUrl, logo: settings.brand.logo_url || undefined,
    sameAs: Object.values(settings.social).filter((u) => typeof u === 'string' && u.startsWith('https://')) };
  return (
    <>
      {enabled[0]?.section_type !== 'hero' && <div className="h-[72px]" />}
      {enabled.map((s, i) => <HomeSection key={s.id} section={s} ctx={ctx} first={i === 0} />)}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org).replace(/</g, '\\u003c') }} />
    </>
  );
}
