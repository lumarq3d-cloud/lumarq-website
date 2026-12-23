import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getCategories } from '@/lib/data/public';
import { Breadcrumbs } from '@/components/site/Breadcrumbs';

export const revalidate = 60;
export const metadata: Metadata = { title: 'Designer Lamp Collections', description: 'Pendant lights, table lamps and floor lamps by LUMARQ. Sculptural designs, 3D printed to order in Rajkot and delivered across India.', alternates: { canonical: '/collections' } };

export default async function CollectionsPage() {
  const cats = await getCategories();
  const top = cats.filter((c) => !c.parent_id);
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-28 pt-32 md:px-10">
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Collections', href: '/collections' }]} />
      <h1 className="mt-6 font-display text-[3.2rem] leading-none md:text-[5rem]">Collections</h1>
      <p className="mt-4 max-w-xl text-graphite md:text-lg">Every room asks for a different kind of light. Begin with the way it will hang, stand or sit.</p>
      {top.length === 0 && <p className="mt-16 text-graphite">Collections will appear here soon.</p>}
      <ul className="mt-16 space-y-20 md:space-y-28">
        {top.map((cat, i) => {
          const subs = cats.filter((s) => s.parent_id === cat.id);
          return (
            <li key={cat.id} className="reveal grid items-center gap-8 md:grid-cols-12 md:gap-12">
              <Link href={`/collections/${cat.slug}`} data-cursor="EXPLORE" className={`group relative block aspect-[16/11] overflow-hidden bg-linen md:col-span-7 ${i % 2 ? 'md:order-2' : ''}`}>
                {cat.image_url ? <Image src={cat.image_url} alt={`${cat.name}`} fill sizes="(min-width:768px) 58vw, 100vw" className="object-cover transition duration-[1400ms] ease-lq group-hover:scale-[1.03]" />
                  : <span className="absolute inset-0 grid place-items-center text-xs uppercase tracking-[0.2em] text-graphite">Image coming soon</span>}
              </Link>
              <div className="md:col-span-5">
                <p className="eyebrow text-graphite tabular">{String(i + 1).padStart(2, '0')} · {cat.productCount} {cat.productCount === 1 ? 'piece' : 'pieces'}</p>
                <h2 className="mt-3 font-display text-[2.6rem] leading-tight md:text-[3.4rem]"><Link href={`/collections/${cat.slug}`}>{cat.name}</Link></h2>
                {cat.description && <p className="mt-3 max-w-md text-graphite">{cat.description}</p>}
                {subs.length > 0 && (
                  <ul className="mt-6 flex flex-wrap gap-2">
                    {subs.map((s) => <li key={s.id}><Link href={`/collections/${s.slug}`} className="inline-block border hairline px-3 py-2 text-xs uppercase tracking-[0.12em] hover:border-ink">{s.name}</Link></li>)}
                  </ul>
                )}
                <Link href={`/collections/${cat.slug}`} className="btn btn-primary mt-8">Explore {cat.name}</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
