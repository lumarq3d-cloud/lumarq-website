import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { PageHeader } from '@/components/admin/ui';
export const metadata = { title: 'Activity Logs' };
const PER = 50;
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const admin = await requireAdmin();
  const page = Math.max(1, parseInt((await searchParams).page || '1') || 1);
  const { data, count } = await admin.supabase.from('activity_logs').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * PER, page * PER - 1);
  const pages = Math.max(1, Math.ceil((count || 0) / PER));
  return (
    <div>
      <PageHeader title="Activity Logs" intro="Every change made in the dashboard, newest first. Entries cannot be edited or deleted." />
      <div className="overflow-x-auto border border-stone/60 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-linen/60 text-left text-xs uppercase tracking-[0.1em] text-graphite"><tr><th className="px-3 py-2">When</th><th className="px-3 py-2">Who</th><th className="px-3 py-2">What</th><th className="px-3 py-2">Details</th></tr></thead>
          <tbody>{data?.map((a) => (
            <tr key={a.id} className="border-t border-stone/40 align-top">
              <td className="whitespace-nowrap px-3 py-2 tabular">{new Date(a.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</td>
              <td className="px-3 py-2">{a.actor_email}</td>
              <td className="px-3 py-2"><span className="capitalize">{a.action}</span> {a.entity_type}</td>
              <td className="max-w-md px-3 py-2 text-xs text-graphite">{Object.keys(a.details || {}).length ? Object.entries(a.details).map(([k, v]) => `${k}: ${String(v)}`).join(' · ') : ''}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center gap-3 text-sm">
        {page > 1 && <Link className="underline" href={`/admin/activity?page=${page - 1}`}>← Newer</Link>}
        <span className="text-graphite">Page {page} of {pages}</span>
        {page < pages && <Link className="underline" href={`/admin/activity?page=${page + 1}`}>Older →</Link>}
      </div>
    </div>
  );
}
