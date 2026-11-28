import { ViewTransition } from 'react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { Cursor } from '@/components/site/Cursor';
import { RevealObserver } from '@/components/site/RevealObserver';
import { getCategories, getHomepageSections, getNav, getSettings, getWhatsAppContacts } from '@/lib/data/public';
import { pickContact } from '@/lib/whatsapp';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, nav, contacts, categories, sections] = await Promise.all([
    getSettings(), getNav(), getWhatsAppContacts(), getCategories(), getHomepageSections(),
  ]);
  const hero = sections.find((s) => s.section_type === 'hero' && s.is_enabled);
  const heroFirst = hero && sections.filter((s) => s.is_enabled)[0]?.id === hero.id && (hero.content as { theme?: string }).theme !== 'light';
  return (
    <>
      <SiteHeader brand={settings.brand.name} logoUrl={settings.brand.logo_url}
        nav={nav.filter((n) => n.location === 'header').map(({ label, href }) => ({ label, href }))}
        overlayOnHome={Boolean(heroFirst)} />
      <main id="main" tabIndex={-1} className="outline-none">
        <ViewTransition>{children}</ViewTransition>
      </main>
      <SiteFooter brand={settings.brand.name} tagline={settings.brand.tagline} blurb={settings.footer.blurb} nav={nav}
        categories={categories.filter((c) => !c.parent_id).map((c) => ({ name: c.name, slug: c.slug }))}
        contact={pickContact(contacts, 'general')} social={settings.social} copyright={settings.brand.copyright || settings.brand.name} />
      <Cursor />
      <RevealObserver />
    </>
  );
}
