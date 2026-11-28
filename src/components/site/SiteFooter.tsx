import Link from 'next/link';
import { Logo } from './Logo';
import { formatDisplayNumber, waLink } from '@/lib/whatsapp';
import type { NavItem, WhatsAppContact } from '@/lib/types';

const SOCIAL_LABEL: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', pinterest: 'Pinterest', youtube: 'YouTube', linkedin: 'LinkedIn' };

export function SiteFooter({ brand, tagline, blurb, nav, categories, contact, social, copyright }: {
  brand: string; tagline: string; blurb: string; nav: NavItem[]; categories: { name: string; slug: string }[];
  contact: WhatsAppContact | null; social: Record<string, string>; copyright: string;
}) {
  const col = (loc: string) => nav.filter((n) => n.location === loc);
  const socials = Object.entries(social).filter(([, url]) => typeof url === 'string' && url.startsWith('https://'));
  return (
    <footer className="on-dark bg-charcoal text-ivory">
      <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-20 md:px-10">
        <div className="grid gap-14 md:grid-cols-12">
          <div className="md:col-span-4">
            <Logo name={brand} />
            <p className="mt-5 font-display text-2xl italic text-amber">{tagline}</p>
            {blurb && <p className="mt-4 max-w-sm text-sm text-stone">{blurb}</p>}
            {contact && (
              <a href={waLink(contact, contact.default_message)} target="_blank" rel="noopener noreferrer" className="btn btn-accent mt-8">
                WhatsApp {formatDisplayNumber(contact)}
              </a>
            )}
          </div>
          <FooterCol title="Collections" items={categories.map((c) => ({ label: c.name, href: `/collections/${c.slug}` }))} />
          <FooterCol title="Explore" items={col('footer_explore')} />
          <FooterCol title="LUMARQ" items={col('footer_company')} />
          {socials.length > 0 && <FooterCol title="Follow" items={socials.map(([k, url]) => ({ label: SOCIAL_LABEL[k] || k, href: url }))} external />}
        </div>
        <div className="mt-20 flex flex-col gap-4 border-t border-white/15 pt-6 text-xs text-stone md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {copyright}. All rights reserved.</p>
          <ul className="flex gap-6">{col('footer_legal').map((n) => <li key={n.id}><Link className="link-underline" href={n.href}>{n.label}</Link></li>)}</ul>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, items, external }: { title: string; items: { label: string; href: string }[]; external?: boolean }) {
  if (!items.length) return null;
  return (
    <div className="md:col-span-2">
      <h2 className="eyebrow text-stone">{title}</h2>
      <ul className="mt-5 space-y-3 text-sm">
        {items.map((i) => (
          <li key={i.href + i.label}>
            {external
              ? <a href={i.href} target="_blank" rel="noopener noreferrer" className="link-underline">{i.label}</a>
              : <Link href={i.href} className="link-underline">{i.label}</Link>}
          </li>
        ))}
      </ul>
    </div>
  );
}
