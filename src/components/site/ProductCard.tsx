import Image from 'next/image';
import Link from 'next/link';
import { ViewTransition } from 'react';
import { AVAILABILITY_LABEL } from '@/lib/format';
import type { ProductCard as Card } from '@/lib/types';
import { SaveButton } from './SavedStore';

export function ProductCard({ p, priority = false, size = 'normal' }: { p: Card; priority?: boolean; size?: 'normal' | 'large' }) {
  return (
    <article className="group relative">
      <Link href={`/products/${p.slug}`} data-cursor="VIEW PRODUCT" className="block">
        <div className={`relative overflow-hidden bg-linen ${size === 'large' ? 'aspect-[4/5]' : 'aspect-[4/5]'}`}>
          {p.image ? (
            <ViewTransition name={`product-${p.id}`}>
              <Image src={p.image.url} alt={p.image.alt || p.name} fill priority={priority}
                sizes={size === 'large' ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw'}
                className={`object-cover transition-[transform,opacity] duration-[1200ms] ease-lq group-hover:scale-[1.035] ${p.hoverImage ? 'group-hover:opacity-0' : ''}`} />
            </ViewTransition>
          ) : <div className="absolute inset-0 grid place-items-center text-xs uppercase tracking-[0.2em] text-graphite">Image coming soon</div>}
          {p.hoverImage && (
            <Image src={p.hoverImage.url} alt="" fill aria-hidden sizes="(min-width: 1280px) 25vw, 50vw"
              className="object-cover opacity-0 transition-opacity duration-700 ease-lq group-hover:opacity-100" />
          )}
          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
            {p.is_new_arrival && <span className="bg-ivory/90 px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.16em]">New</span>}
            {p.is_featured && <span className="bg-ink/85 px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-ivory">Signature</span>}
            {p.is_demo && <span className="bg-champagne px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-ink">Demo</span>}
          </div>
        </div>
        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-[1.45rem] leading-tight">{p.name}</h3>
            <p className="mt-1 text-xs uppercase tracking-[0.16em] text-graphite">
              {p.categoryName}{p.availability !== 'in_stock' && p.availability !== 'made_to_order' ? ` · ${AVAILABILITY_LABEL[p.availability]}` : ''}
            </p>
          </div>
          {p.colours.length > 0 && (
            <ul className="mt-2 flex shrink-0 -space-x-1" aria-label={`Available in ${p.colours.map((c) => c.name).join(', ')}`}>
              {p.colours.slice(0, 5).map((c) => (
                <li key={c.hex + c.name} title={c.name} className="h-3.5 w-3.5 rounded-full border border-ivory ring-1 ring-stone/60" style={{ background: c.hex }} />
              ))}
              {p.colours.length > 5 && <li className="pl-2 text-[0.65rem] text-graphite">+{p.colours.length - 5}</li>}
            </ul>
          )}
        </div>
      </Link>
      <div className="absolute right-2 top-2"><SaveButton id={p.id} name={p.name} /></div>
    </article>
  );
}

export function ProductGrid({ products }: { products: Card[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
      {products.map((p, i) => <li key={p.id} className="reveal"><ProductCard p={p} priority={i < 4} /></li>)}
    </ul>
  );
}
