import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getInspirations } from '@/lib/data/public';
export const revalidate = 60;
export const metadata: Metadata = { title: 'Inspiration', description: 'Curated lighting for living rooms, dining rooms, bedrooms and sculptural spaces.', alternates: { canonical: '/inspiration' } };
export default async function InspirationPage() {
  const list = await getInspirations();
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-28 pt-32 md:px-10">
      <p className="eyebrow text-graphite">Inspiration</p>
      <h1 className="mt-3 font-display text-[3.2rem] leading-none md:text-[5rem]">Light, room by room</h1>
      {!list.length && <p className="mt-16 text-graphite">Curated collections will appear here soon.</p>}
      <ul className="mt-16 grid gap-x-6 gap-y-16 md:grid-cols-2">
        {list.map((c, i) => (
          <li key={c.id} className={`reveal ${i % 3 === 0 ? 'md:col-span-2' : ''}`}>
            <Link href={`/inspiration/${c.slug}`} data-cursor="DISCOVER" className="group block">
              <div className={`relative overflow-hidden bg-linen ${i % 3 === 0 ? 'aspect-[21/9]' : 'aspect-[4/3]'}`}>
                {c.cover_url && <Image src={c.cover_url} alt="" fill sizes={i % 3 === 0 ? '100vw' : '50vw'} className="object-cover transition duration-[1400ms] ease-lq group-hover:scale-[1.03]" />}
              </div>
              <h2 className="mt-5 font-display text-4xl">{c.title}</h2>
              {c.description && <p className="mt-2 max-w-xl text-graphite">{c.description}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
