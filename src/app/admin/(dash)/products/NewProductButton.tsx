'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createProduct } from './actions';
import { btnDark, inputCls, useAction } from '@/components/admin/ui';
export function NewProductButton() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const { run, busy } = useAction();
  const router = useRouter();
  if (!open) return <button type="button" className={btnDark} onClick={() => setOpen(true)}>+ Add product</button>;
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => createProduct(name)); if (r.ok && r.id) router.push(`/admin/products/${r.id}`); }}>
      <label className="text-sm font-semibold">Product name<input autoFocus required value={name} onChange={(e) => setName(e.target.value)} className={`${inputCls} w-64`} placeholder="e.g. Aurel Pendant" /></label>
      <button className={btnDark} disabled={busy}>{busy ? 'Creating…' : 'Create draft'}</button>
      <button type="button" className="h-11 px-2 text-sm underline" onClick={() => setOpen(false)}>Cancel</button>
    </form>
  );
}
