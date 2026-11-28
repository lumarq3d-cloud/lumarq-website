import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { Prose } from '@/components/site/Prose';
export default async function ArticlePreview({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { data: a } = await admin.supabase.from('journal_articles').select('*').eq('id', (await params).id).maybeSingle();
  if (!a) notFound();
  return (
    <article className="pb-28 pt-32">
      <h1 className="mx-auto max-w-3xl px-5 text-center font-display text-[2.8rem] leading-[1.05] md:text-[4.4rem]">{a.title}</h1>
      {a.cover_url && <img src={a.cover_url} alt="" className="mx-auto mt-14 w-full max-w-[1200px]" />}
      <div className="mx-auto mt-14 max-w-[68ch] px-5">{a.excerpt && <p className="mb-10 font-display text-2xl">{a.excerpt}</p>}<Prose markdown={a.body} /></div>
    </article>
  );
}
