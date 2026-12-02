import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { DemoRemover } from './DemoRemover';
export const metadata = { title: 'Overview' };

export default async function Overview({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const admin = await requireAdmin();
  const db = admin.supabase;
  const c = async (t: string, f?: (q: any) => any) => { let q = db.from(t).select('*', { count: 'exact', head: true }); if (f) q = f(q); const { count } = await q; return count ?? 0; }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const [total, published, drafts, cats, newEnq, demo, activity, recent, wa] = await Promise.all([
    c('products'), c('products', (q) => q.eq('status', 'published')), c('products', (q) => q.eq('status', 'draft')), c('categories'),
    c('enquiries', (q) => q.eq('status', 'new')), c('products', (q) => q.eq('is_demo', true)),
    db.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(8),
    db.from('products').select('id,name,status,updated_at').order('updated_at', { ascending: false }).limit(5),
    c('whatsapp_contacts', (q) => q.eq('is_active', true)),
  ]);
  const { password } = await searchParams;
  const stats = [['Total products', total], ['Published', published], ['Drafts', drafts], ['Categories', cats], ['New enquiries', newEnq]] as const;
  const quick = [['Add product', '/admin/products'], ['Upload media', '/admin/media'], ['Add category', '/admin/categories'], ['Create article', '/admin/journal'], ['Edit homepage', '/admin/homepage'], ['Manage WhatsApp', '/admin/whatsapp'], ['Manage colours', '/admin/colours'], ['View enquiries', '/admin/enquiries']];
  return (
    <div className="space-y-8">
      {password === 'updated' && <p role="status" className="border border-stone bg-white p-4 text-sm">Your password has been changed.</p>}
      <div><h1 className="font-display text-4xl md:text-5xl">Good to see you.</h1><p className="mt-2 text-sm text-graphite">Here is what is happening on the LUMARQ website.</p></div>
      {wa === 0 && <p role="alert" className="border border-[#7a2a2a] bg-white p-4 text-sm">No WhatsApp number is active — customers cannot enquire. <Link href="/admin/whatsapp" className="underline">Fix this</Link>.</p>}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map(([l, n]) => <li key={l} className="border border-stone/60 bg-white p-5"><p className="text-xs uppercase tracking-[0.12em] text-graphite">{l}</p><p className="mt-2 font-display text-4xl tabular">{n}</p></li>)}
      </ul>
      <section><h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em]">Quick actions</h2>
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">{quick.map(([l, h]) => <li key={l}><Link href={h} className="flex min-h-[56px] items-center border border-stone/60 bg-white px-4 text-sm hover:border-ink">{l} →</Link></li>)}</ul>
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="border border-stone/60 bg-white p-5"><h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em]">Recently edited products</h2>
          <ul className="divide-y divide-stone/40 text-sm">{recent.data?.map((p) => <li key={p.id} className="flex justify-between py-2"><Link href={`/admin/products/${p.id}`} className="underline-offset-2 hover:underline">{p.name}</Link><span className="text-xs text-graphite">{p.status}</span></li>)}</ul>
        </section>
        <section className="border border-stone/60 bg-white p-5"><h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em]">Recent activity</h2>
          <ul className="divide-y divide-stone/40 text-sm">{activity.data?.map((a) => <li key={a.id} className="py-2"><span className="capitalize">{a.action}</span> {a.entity_type} <span className="text-xs text-graphite">· {new Date(a.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</span></li>)}</ul>
          <Link href="/admin/activity" className="mt-3 inline-block text-xs underline">All activity →</Link>
        </section>
      </div>
      {demo > 0 && <DemoRemover count={demo} />}
    </div>
  );
}
