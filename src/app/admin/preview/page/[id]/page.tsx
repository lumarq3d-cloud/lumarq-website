import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { Prose } from '@/components/site/Prose';
export default async function PagePreview({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { data: p } = await admin.supabase.from('website_pages').select('*').eq('id', (await params).id).maybeSingle();
  if (!p) notFound();
  return (
    <div className="mx-auto max-w-[900px] px-5 pb-28 pt-32 md:px-10">
      <h1 className="font-display text-[3.2rem] leading-none md:text-[5rem]">{p.draft_title ?? p.title}</h1>
      {p.hero_image_url && <img src={p.hero_image_url} alt="" className="mt-12 w-full" />}
      <Prose markdown={p.draft_body ?? p.body} className="mt-12" />
    </div>
  );
}
