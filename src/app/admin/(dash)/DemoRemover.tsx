'use client';
import { useRouter } from 'next/navigation';
import { removeDemo } from './actions';
import { btnDark, useAction, useConfirm } from '@/components/admin/ui';
export function DemoRemover({ count }: { count: number }) {
  const { run, busy } = useAction(); const { ask, dialog } = useConfirm(); const router = useRouter();
  return (
    <section className="border border-champagne bg-white p-5">
      <h2 className="text-sm font-semibold uppercase tracking-[0.14em]">Demonstration content</h2>
      <p className="mt-2 text-sm text-graphite">The site includes {count} demonstration products plus demo articles, collections and images so you can review the design. Remove them before launch — your own products and settings are not touched.</p>
      <button type="button" className={`${btnDark} mt-4`} disabled={busy} onClick={async () => { if (await ask('Remove all demonstration content?', 'Demo products, articles, collections and their images are deleted.', 'Remove')) { const r = await run(() => removeDemo()); if (r.ok) router.refresh(); } }}>Remove demo content</button>
      {dialog}
    </section>
  );
}
