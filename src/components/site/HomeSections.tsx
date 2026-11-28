import Image from 'next/image';
import Link from 'next/link';
import { ProductCard } from './ProductCard';
import { SectionHeading } from './SectionHeading';
import { MagneticLink } from './MagneticLink';
import { Prose } from './Prose';
import { WaIcon } from './WaIcon';
import { formatDate } from '@/lib/format';
import { waLink } from '@/lib/whatsapp';
import type { Article, Category, HomepageSection, Inspiration, WhatsAppContact } from '@/lib/types';
import type { CatalogueItem } from '@/lib/data/public';

type Ctx = {
  catalogue: CatalogueItem[]; categories: (Category & { productCount: number })[]; articles: Article[];
  inspirations: Inspiration[]; contact: WhatsAppContact | null; brandName: string;
};
type Link2 = { label?: string; href?: string };
// Content is admin-edited JSON; read it defensively.
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const safeHref = (h?: string) => (h && (h.startsWith('/') || h.startsWith('https://')) ? h : '/');

export function HomeSection({ section, ctx, first }: { section: HomepageSection; ctx: Ctx; first: boolean }) {
  const c = section.content as Record<string, unknown>;
  switch (section.section_type) {
    case 'hero': return <Hero c={c} first={first} />;
    case 'featured_categories': return <FeaturedCategories c={c} ctx={ctx} />;
    case 'signature_collection': return <Signature c={c} ctx={ctx} />;
    case 'design_philosophy': return <Philosophy c={c} />;
    case 'interiors': return <Interiors c={c} ctx={ctx} />;
    case 'new_arrivals': return <NewArrivals c={c} ctx={ctx} />;
    case 'journal_preview': return <JournalPreview c={c} ctx={ctx} />;
    case 'brand_story': return <BrandStory c={c} />;
    case 'whatsapp_cta': return <WhatsAppCta c={c} ctx={ctx} />;
    case 'rich_text': return (
      <section className="mx-auto max-w-[1440px] px-5 py-24 md:px-10">
        {str(c.heading) && <SectionHeading heading={str(c.heading)} />}
        <Prose markdown={str(c.body)} className="mt-8" />
      </section>
    );
    default: return null;
  }
}

function Hero({ c, first }: { c: Record<string, unknown>; first: boolean }) {
  const pos = str(c.text_position, 'left');
  const dark = str(c.theme, 'dark') !== 'light';
  const overlay = Math.min(0.85, Math.max(0, Number(c.overlay ?? 0.35)));
  const primary = (c.primary || {}) as Link2; const secondary = (c.secondary || {}) as Link2;
  const img = str(c.image_url); const mobile = str(c.mobile_image_url) || img; const video = str(c.video_url);
  const align = pos === 'center' ? 'items-center text-center' : pos === 'right' ? 'items-end text-right' : 'items-start';
  return (
    <section className={`relative flex min-h-[100svh] overflow-hidden ${dark ? 'on-dark bg-charcoal text-ivory' : 'bg-linen text-ink'}`} aria-label="Introduction">
      {/* the lamp: a glow that "switches on" as the page loads */}
      <div aria-hidden className="absolute inset-0 animate-[lq-on_2.2s_var(--lq-ease)_both]">
        {img && <Image src={img} alt="" fill priority={first} sizes="100vw" className="hidden object-cover md:block" />}
        {mobile && <Image src={mobile} alt="" fill priority={first} sizes="100vw" className="object-cover md:hidden" />}
        {video && <video className="absolute inset-0 h-full w-full object-cover motion-reduce:hidden" src={video} autoPlay muted loop playsInline poster={img || undefined} />}
        {!img && !video && <div className="absolute inset-0 bg-[radial-gradient(circle_at_68%_38%,color-mix(in_srgb,var(--lq-amber)_55%,transparent),transparent_42%)]" />}
      </div>
      <div aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(${pos === 'right' ? '270deg' : '90deg'}, rgba(20,20,19,${overlay + 0.25}) 0%, rgba(20,20,19,${overlay}) 45%, rgba(20,20,19,0) 80%)` }} />
      <div className={`relative mx-auto flex w-full max-w-[1440px] flex-col justify-end px-5 pb-20 pt-32 md:justify-center md:px-10 ${align}`}>
        <div className="max-w-xl">
          {str(c.eyebrow) && <p className="eyebrow animate-[lq-rise_1s_.3s_var(--lq-ease)_both] text-amber">{str(c.eyebrow)}</p>}
          <h1 className="mt-5 animate-[lq-rise_1.1s_.45s_var(--lq-ease)_both] font-display text-[3.4rem] leading-[0.98] md:text-[5.6rem]">{str(c.heading, 'Light, shaped into art.')}</h1>
          {str(c.text) && <p className="mt-6 max-w-md animate-[lq-rise_1.1s_.6s_var(--lq-ease)_both] text-base opacity-85 md:text-lg">{str(c.text)}</p>}
          <div className={`mt-10 flex flex-wrap gap-3 animate-[lq-rise_1.1s_.75s_var(--lq-ease)_both] ${pos === 'center' ? 'justify-center' : pos === 'right' ? 'justify-end' : ''}`}>
            {primary.label && <MagneticLink href={safeHref(primary.href)} className="btn btn-accent">{primary.label}</MagneticLink>}
            {secondary.label && <Link href={safeHref(secondary.href)} className="btn btn-ghost">{secondary.label}</Link>}
          </div>
        </div>
      </div>
      <style>{`@keyframes lq-on{from{opacity:.15;filter:brightness(.35)}to{opacity:1;filter:none}}@keyframes lq-rise{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}`}</style>
    </section>
  );
}

function FeaturedCategories({ c, ctx }: { c: Record<string, unknown>; ctx: Ctx }) {
  const chosen = ids(c.category_ids);
  const cats = (chosen.length ? chosen.map((id) => ctx.categories.find((x) => x.id === id)) : ctx.categories.filter((x) => x.is_featured && !x.parent_id))
    .filter(Boolean).slice(0, 5) as Ctx['categories'];
  if (!cats.length) return null;
  return (
    <section className="mx-auto max-w-[1440px] px-5 py-24 md:px-10 md:py-32">
      <SectionHeading eyebrow={str(c.eyebrow)} heading={str(c.heading, 'Collections')} intro={str(c.intro)} />
      <ul className="mt-14 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {cats.map((cat, i) => (
          <li key={cat.id} className={`reveal ${i === 0 ? 'col-span-2 md:row-span-2' : ''}`}>
            <Link href={`/collections/${cat.slug}`} data-cursor="EXPLORE" className="group relative block h-full min-h-[220px] overflow-hidden bg-charcoal text-ivory md:min-h-[300px]">
              {cat.image_url && <Image src={cat.image_url} alt="" fill sizes={i === 0 ? '(min-width:768px) 50vw, 100vw' : '(min-width:768px) 25vw, 50vw'} className="object-cover opacity-90 transition duration-[1400ms] ease-lq group-hover:scale-105 group-hover:opacity-100" />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 md:p-7">
                <h3 className={`font-display leading-none ${i === 0 ? 'text-4xl md:text-5xl' : 'text-2xl md:text-3xl'}`}>{cat.name}</h3>
                <p className="mt-2 text-xs uppercase tracking-[0.18em] text-ivory/80">{cat.productCount} {cat.productCount === 1 ? 'piece' : 'pieces'}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Signature({ c, ctx }: { c: Record<string, unknown>; ctx: Ctx }) {
  const chosen = ids(c.product_ids);
  const products = (chosen.length ? chosen.map((id) => ctx.catalogue.find((p) => p.id === id)) : ctx.catalogue.filter((p) => p.is_featured))
    .filter(Boolean).slice(0, 5) as CatalogueItem[];
  if (!products.length) return null;
  const [lead, ...rest] = products;
  return (
    <section className="bg-linen">
      <div className="mx-auto max-w-[1440px] px-5 py-24 md:px-10 md:py-32">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading eyebrow={str(c.eyebrow)} heading={str(c.heading, 'Signature collection')} intro={str(c.intro)} />
          <Link href="/collections" className="link-underline self-start text-xs font-semibold uppercase tracking-[0.18em] md:self-auto">View all lamps</Link>
        </div>
        <div className="mt-14 grid gap-x-6 gap-y-12 md:grid-cols-12">
          <div className="reveal md:col-span-6"><ProductCard p={lead} size="large" /></div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:col-span-6 md:gap-x-6">
            {rest.map((p) => <li key={p.id} className="reveal"><ProductCard p={p} /></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Philosophy({ c }: { c: Record<string, unknown> }) {
  const pillars = Array.isArray(c.pillars) ? (c.pillars as { title?: string; text?: string }[]) : [];
  return (
    <section className="mx-auto grid max-w-[1440px] gap-14 px-5 py-24 md:grid-cols-12 md:px-10 md:py-36">
      <div className="md:col-span-7">
        <p className="eyebrow reveal text-graphite">{str(c.eyebrow, 'Design philosophy')}</p>
        <h2 className="reveal mt-5 font-display text-[2.4rem] leading-[1.08] md:text-[3.6rem]">{str(c.heading)}</h2>
        {str(c.text) && <p className="reveal mt-6 max-w-xl text-graphite md:text-lg">{str(c.text)}</p>}
        <dl className="mt-14 grid gap-10 sm:grid-cols-3">
          {pillars.map((p, i) => (
            <div key={i} className="reveal border-t hairline pt-5">
              <dt className="font-display text-2xl">{p.title}</dt>
              <dd className="mt-2 text-sm text-graphite">{p.text}</dd>
            </div>
          ))}
        </dl>
      </div>
      {str(c.image_url) && (
        <div className="reveal relative aspect-[4/5] overflow-hidden bg-linen md:col-span-5">
          <Image src={str(c.image_url)} alt="" fill sizes="(min-width:768px) 40vw, 100vw" className="object-cover" />
        </div>
      )}
    </section>
  );
}

function Interiors({ c, ctx }: { c: Record<string, unknown>; ctx: Ctx }) {
  const chosen = ids(c.collection_ids);
  const list = (chosen.length ? chosen.map((id) => ctx.inspirations.find((x) => x.id === id)) : ctx.inspirations).filter(Boolean).slice(0, 5) as Inspiration[];
  if (!list.length) return null;
  return (
    <section className="on-dark bg-charcoal text-ivory">
      <div className="mx-auto max-w-[1440px] px-5 py-24 md:px-10 md:py-32">
        <div className="[&_.text-graphite]:text-stone"><SectionHeading eyebrow={str(c.eyebrow)} heading={str(c.heading, 'Lighting in interiors')} intro={str(c.intro)} /></div>
        <ul className="-mx-5 mt-14 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {list.map((col) => (
            <li key={col.id} className="reveal w-[78vw] shrink-0 snap-start md:w-auto">
              <Link href={`/inspiration/${col.slug}`} data-cursor="DISCOVER" className="group block">
                <div className="relative aspect-[3/4] overflow-hidden bg-black/30">
                  {col.cover_url && <Image src={col.cover_url} alt="" fill sizes="(min-width:768px) 33vw, 80vw" className="object-cover transition duration-[1400ms] ease-lq group-hover:scale-105" />}
                </div>
                <h3 className="mt-4 font-display text-3xl">{col.title}</h3>
                {col.description && <p className="mt-1 text-sm text-stone">{col.description}</p>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function NewArrivals({ c, ctx }: { c: Record<string, unknown>; ctx: Ctx }) {
  const limit = Math.min(12, Math.max(2, Number(c.limit) || 6));
  const products = [...ctx.catalogue].sort((a, b) => Number(b.is_new_arrival) - Number(a.is_new_arrival) || (b.published_at || '').localeCompare(a.published_at || '')).slice(0, limit);
  if (!products.length) return null;
  return (
    <section className="mx-auto max-w-[1440px] px-5 py-24 md:px-10 md:py-32">
      <SectionHeading eyebrow={str(c.eyebrow)} heading={str(c.heading, 'New arrivals')} />
      <ul className="-mx-5 mt-14 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
        {products.map((p) => <li key={p.id} className="reveal w-[62vw] shrink-0 snap-start md:w-auto"><ProductCard p={p} /></li>)}
      </ul>
    </section>
  );
}

function JournalPreview({ c, ctx }: { c: Record<string, unknown>; ctx: Ctx }) {
  const list = ctx.articles.slice(0, Math.min(6, Math.max(1, Number(c.limit) || 3)));
  if (!list.length) return null;
  return (
    <section className="bg-linen">
      <div className="mx-auto max-w-[1440px] px-5 py-24 md:px-10 md:py-32">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading eyebrow={str(c.eyebrow)} heading={str(c.heading, 'Journal')} />
          <Link href="/journal" className="link-underline self-start text-xs font-semibold uppercase tracking-[0.18em]">All articles</Link>
        </div>
        <ul className="mt-14 grid gap-10 md:grid-cols-3">
          {list.map((a) => <li key={a.id} className="reveal"><ArticleCard a={a} /></li>)}
        </ul>
      </div>
    </section>
  );
}

export function ArticleCard({ a }: { a: Article }) {
  return (
    <Link href={`/journal/${a.slug}`} data-cursor="READ" className="group block">
      <div className="relative aspect-[3/2] overflow-hidden bg-stone/30">
        {a.cover_url && <Image src={a.cover_url} alt="" fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover transition duration-[1400ms] ease-lq group-hover:scale-105" />}
      </div>
      <p className="mt-5 text-xs uppercase tracking-[0.16em] text-graphite">{formatDate(a.published_at)}{a.reading_minutes ? ` · ${a.reading_minutes} min read` : ''}{a.is_demo ? ' · Demo' : ''}</p>
      <h3 className="mt-2 font-display text-[1.75rem] leading-tight">{a.title}</h3>
      {a.excerpt && <p className="mt-2 text-sm text-graphite">{a.excerpt}</p>}
    </Link>
  );
}

function BrandStory({ c }: { c: Record<string, unknown> }) {
  const link = (c.link || {}) as Link2;
  return (
    <section className="mx-auto grid max-w-[1440px] items-center gap-12 px-5 py-24 md:grid-cols-2 md:px-10 md:py-32">
      <div className="reveal relative aspect-[5/4] overflow-hidden bg-linen">
        {str(c.image_url) && <Image src={str(c.image_url)} alt="" fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover" />}
      </div>
      <div className="md:pl-10">
        <p className="eyebrow reveal text-graphite">{str(c.eyebrow, 'About')}</p>
        <h2 className="reveal mt-4 font-display text-[2.6rem] leading-tight md:text-[3.4rem]">{str(c.heading)}</h2>
        <p className="reveal mt-5 max-w-lg text-graphite md:text-lg">{str(c.text)}</p>
        {link.label && <Link href={safeHref(link.href)} className="reveal btn btn-ghost mt-8">{link.label}</Link>}
      </div>
    </section>
  );
}

function WhatsAppCta({ c, ctx }: { c: Record<string, unknown>; ctx: Ctx }) {
  if (!ctx.contact) return null;
  return (
    <section className="on-dark relative overflow-hidden bg-charcoal text-ivory">
      <div aria-hidden className="absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--lq-amber)_35%,transparent),transparent_65%)]" />
      <div className="relative mx-auto flex max-w-[1440px] flex-col items-start gap-8 px-5 py-24 md:flex-row md:items-center md:justify-between md:px-10">
        <div className="max-w-xl">
          <h2 className="reveal font-display text-[2.4rem] leading-tight md:text-[3.2rem]">{str(c.heading, 'Have a space in mind?')}</h2>
          <p className="reveal mt-4 text-stone md:text-lg">{str(c.text)}</p>
        </div>
        <MagneticLink external href={waLink(ctx.contact, ctx.contact.default_message)} className="btn btn-accent">
          <WaIcon /> {str(c.button_label, 'Chat on WhatsApp')}
        </MagneticLink>
      </div>
    </section>
  );
}
