import SiteLayout from '@/app/(site)/layout';
import { requireAdmin } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };
export default async function PreviewLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <div className="fixed bottom-4 left-1/2 z-[90] -translate-x-1/2 bg-champagne px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink shadow-lg" role="status">Preview — not visible to customers</div>
      <SiteLayout>{children}</SiteLayout>
    </>
  );
}
