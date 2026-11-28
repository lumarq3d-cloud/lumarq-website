import { requireAdmin } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/service';
import { Card, PageHeader } from '@/components/admin/ui';
import { SecurityForms } from './SecurityForms';
export const metadata = { title: 'Admin Security' };
const weekAgo = () => new Date(Date.now() - 7 * 86400_000).toISOString();
export default async function Page() {
  const admin = await requireAdmin();
  const since = weekAgo();
  const svc = serviceClient();
  const [{ count: failed }, { data: admins }] = await Promise.all([
    svc.from('login_attempts').select('*', { count: 'exact', head: true }).eq('success', false).gte('created_at', since),
    svc.from('admin_profiles').select('email,role,created_at'),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="Admin Security" intro="Only the accounts listed below can open this dashboard. There is no public sign-up." />
      <div className="grid gap-6 lg:grid-cols-2">
        <SecurityForms />
        <Card title="Access">
          <ul className="divide-y divide-stone/40 text-sm">{admins?.map((a) => <li key={a.email} className="flex justify-between py-2"><span>{a.email}</span><span className="text-xs uppercase text-graphite">{a.role}</span></li>)}</ul>
          <p className="mt-4 text-sm">Failed sign-in attempts in the last 7 days: <strong className="tabular">{failed ?? 0}</strong></p>
          <p className="mt-1 text-xs text-graphite">After 5 failed attempts from one address or for one email in 15 minutes, sign-in is paused.</p>
        </Card>
      </div>
      <Card title="How LUMARQ is protected">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Passwords are stored by Supabase Auth (hashed); this website never sees or stores them.</li>
          <li>Every dashboard page and action checks on the server that you are an administrator; the database enforces the same rule (row-level security).</li>
          <li>Original STL and private documents are kept in a private storage bucket and downloaded only through short-lived links.</li>
          <li>Uploaded files are checked by type and size; images are re-encoded, which strips hidden data such as GPS location.</li>
          <li>All changes are recorded in Activity Logs.</li>
        </ul>
      </Card>
    </div>
  );
}
