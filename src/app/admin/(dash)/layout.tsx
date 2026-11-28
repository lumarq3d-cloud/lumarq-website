import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/auth';
import { Sidebar } from '@/components/admin/Sidebar';
import { ToastProvider } from '@/components/admin/ui';

export const metadata: Metadata = { title: { default: 'Dashboard', template: '%s · LUMARQ Dashboard' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const { count } = await admin.supabase.from('enquiries').select('*', { count: 'exact', head: true }).eq('status', 'new');
  return (
    <ToastProvider>
      <div className="min-h-screen bg-[#F7F5F0] text-ink">
        <Sidebar email={admin.email} newEnquiries={count ?? 0} />
        <main className="px-4 py-8 md:px-8 lg:ml-64 lg:px-12 lg:py-10">{children}</main>
      </div>
    </ToastProvider>
  );
}
