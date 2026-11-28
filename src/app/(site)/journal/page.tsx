import type { Metadata } from 'next';
import { getArticles } from '@/lib/data/public';
import { ArticleCard } from '@/components/site/HomeSections';
export const revalidate = 60;
export const metadata: Metadata = { title: 'Journal', description: 'Notes on light, interiors and design.', alternates: { canonical: '/journal' } };
export default async function JournalPage() {
  const articles = await getArticles(60);
  const [lead, ...rest] = articles;
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-28 pt-32 md:px-10">
      <p className="eyebrow text-graphite">Journal</p>
      <h1 className="mt-3 font-display text-[3.2rem] leading-none md:text-[5rem]">Notes on light &amp; space</h1>
      {!lead && <p className="mt-16 text-graphite">Articles will appear here soon.</p>}
      {lead && <div className="reveal mt-16 md:w-2/3"><ArticleCard a={lead} /></div>}
      <ul className="mt-20 grid gap-x-8 gap-y-16 md:grid-cols-3">{rest.map((a) => <li key={a.id} className="reveal"><ArticleCard a={a} /></li>)}</ul>
    </div>
  );
}
