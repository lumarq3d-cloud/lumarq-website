'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useList } from './SavedStore';

type Card = { id: string; slug: string; name: string; categoryName: string | null; image: { url: string; alt: string | null } | null };

export function useCards(ids: string[], detail = false) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    if (!key) return;
    let live = true;
    fetch(`/api/products?ids=${key}${detail ? '&detail=1' : ''}`).then((r) => r.json()).then((d) => { if (live) setCards(d.products); }).catch(() => live && setCards([]));
    return () => { live = false; };
  }, [key, detail]);
  return key ? cards : [];
}

export function RecentlyViewed({ excludeId }: { excludeId?: string }) {
  const ids = useList('recent').filter((id) => id !== excludeId).slice(0, 6);
  const cards = useCards(ids);
  if (!cards || !cards.length) return null;
  return (
    <section className="mt-24" aria-labelledby="recent-h">
      <h2 id="recent-h" className="eyebrow text-graphite">Recently viewed</h2>
      <ul className="mt-6 flex gap-4 overflow-x-auto pb-2">
        {cards.map((c) => (
          <li key={c.id} className="w-36 shrink-0">
            <Link href={`/products/${c.slug}`} className="block">
              <div className="relative aspect-square bg-linen">{c.image && <Image src={c.image.url} alt={c.image.alt || c.name} fill sizes="144px" className="object-cover" />}</div>
              <p className="mt-2 text-sm">{c.name}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
