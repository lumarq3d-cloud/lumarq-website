'use client';
import Image from 'next/image';
import Link from 'next/link';
import { lists, useList } from '@/components/site/SavedStore';
import { useCards } from '@/components/site/RecentlyViewed';

type Detail = {
  id: string; slug: string; name: string; categoryName: string | null; image: { url: string; alt: string | null } | null;
  colours: { name: string; hex: string }[]; finishNames: string[]; material: string | null; installation: string | null;
  height: number | null; width: number | null; depth: number | null; diameter: number | null; unit: string; sizes: string[];
  specs: { spec_group: string; label: string; value: string }[];
};

export function CompareView() {
  const ids = useList('compare');
  const cards = useCards(ids, true) as unknown as Detail[] | null;
  if (cards === null) return <p className="mt-12 text-graphite">Loading…</p>;
  if (!cards.length) return (
    <div className="mt-16 border-t hairline pt-10">
      <p className="font-display text-3xl">No lamps to compare yet.</p>
      <p className="mt-2 text-graphite">Press “Compare” on a product page to add it here.</p>
      <Link href="/collections" className="btn btn-primary mt-8">Explore collections</Link>
    </div>
  );
  const dim = (v: number | null, u: string) => (v ? `${Number(v)} ${u}` : '—');
  const techLabels = [...new Set(cards.flatMap((c) => c.specs.filter((s) => s.spec_group === 'technical').map((s) => s.label)))];
  const rows: { label: string; cell: (c: Detail) => React.ReactNode }[] = [
    { label: 'Category', cell: (c) => c.categoryName || '—' },
    { label: 'Height', cell: (c) => dim(c.height, c.unit) }, { label: 'Width', cell: (c) => dim(c.width, c.unit) },
    { label: 'Depth', cell: (c) => dim(c.depth, c.unit) }, { label: 'Diameter', cell: (c) => dim(c.diameter, c.unit) },
    { label: 'Sizes', cell: (c) => c.sizes.join(', ') || '—' },
    { label: 'Materials', cell: (c) => [c.material, ...c.specs.filter((s) => s.spec_group === 'materials').map((s) => s.value)].filter(Boolean).join(', ') || '—' },
    { label: 'Finishes', cell: (c) => c.finishNames.join(', ') || '—' },
    { label: 'Colours', cell: (c) => c.colours.length ? <span className="flex flex-wrap gap-1.5">{c.colours.map((x) => <span key={x.name} title={x.name} className="h-4 w-4 rounded-full ring-1 ring-stone" style={{ background: x.hex }} />)}</span> : '—' },
    { label: 'Installation', cell: (c) => c.installation || '—' },
    ...techLabels.map((l) => ({ label: l, cell: (c: Detail) => c.specs.find((s) => s.spec_group === 'technical' && s.label === l)?.value || '—' })),
  ];
  return (
    <div className="mt-12 overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <caption className="sr-only">Lamp comparison</caption>
        <thead>
          <tr>
            <th scope="col" className="w-40" />
            {cards.map((c) => (
              <th key={c.id} scope="col" className="px-3 pb-6 text-left align-top font-normal">
                <Link href={`/products/${c.slug}`} className="block">
                  <div className="relative aspect-square bg-linen">{c.image && <Image src={c.image.url} alt={c.image.alt || c.name} fill sizes="25vw" className="object-cover" />}</div>
                  <span className="mt-3 block font-display text-2xl">{c.name}</span>
                </Link>
                <button type="button" className="link-underline mt-1 text-xs uppercase tracking-[0.14em]" onClick={() => lists.remove('compare', c.id)}>Remove</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t hairline">
              <th scope="row" className="py-3 pr-3 text-left font-normal text-graphite">{r.label}</th>
              {cards.map((c) => <td key={c.id} className="px-3 py-3 tabular">{r.cell(c)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
