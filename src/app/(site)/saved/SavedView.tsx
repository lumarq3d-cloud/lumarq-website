'use client';
import Image from 'next/image';
import Link from 'next/link';
import { lists, useList } from '@/components/site/SavedStore';
import { RecentlyViewed, useCards } from '@/components/site/RecentlyViewed';

export function SavedView() {
  const ids = useList('saved');
  const cards = useCards(ids);
  const compare = useList('compare');
  return (
    <>
      {cards === null ? <p className="mt-12 text-graphite">Loading…</p> : cards.length === 0 ? (
        <div className="mt-16 border-t hairline pt-10">
          <p className="font-display text-3xl">Nothing saved yet.</p>
          <p className="mt-2 text-graphite">Tap the heart on any lamp to keep it here.</p>
          <Link href="/collections" className="btn btn-primary mt-8">Explore collections</Link>
        </div>
      ) : (
        <>
          {compare.length > 1 && <Link href="/compare" className="btn btn-accent mt-8">Compare {compare.length} lamps</Link>}
          <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">
            {cards.map((c) => (
              <li key={c.id}>
                <Link href={`/products/${c.slug}`} className="block">
                  <div className="relative aspect-[4/5] bg-linen">{c.image && <Image src={c.image.url} alt={c.image.alt || c.name} fill sizes="25vw" className="object-cover" />}</div>
                  <h2 className="mt-3 font-display text-2xl">{c.name}</h2>
                </Link>
                <div className="mt-2 flex gap-4 text-xs font-semibold uppercase tracking-[0.14em]">
                  <button type="button" className="link-underline" onClick={() => lists.remove('saved', c.id)}>Remove</button>
                  <button type="button" className="link-underline" onClick={() => lists.toggle('compare', c.id)} aria-pressed={compare.includes(c.id)}>{compare.includes(c.id) ? 'In compare' : 'Compare'}</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <RecentlyViewed />
    </>
  );
}
