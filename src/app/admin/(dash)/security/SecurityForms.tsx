'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { btnDark, btnSm, Card, inputCls, useAction, useConfirm } from '@/components/admin/ui';
import { changePassword, signOutEverywhere } from './actions';
export function SecurityForms() {
  const [cur, setCur] = useState(''); const [n1, setN1] = useState(''); const [n2, setN2] = useState('');
  const { run, busy } = useAction(); const { ask, dialog } = useConfirm(); const router = useRouter();
  return (
    <Card title="Change password">
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (n1 !== n2) { alert('The new passwords do not match.'); return; } const r = await run(() => changePassword(cur, n1)); if (r.ok) { setCur(''); setN1(''); setN2(''); } }}>
        <label className="block text-sm font-semibold">Current password<input type="password" autoComplete="current-password" required className={inputCls} value={cur} onChange={(e) => setCur(e.target.value)} /></label>
        <label className="block text-sm font-semibold">New password<input type="password" autoComplete="new-password" minLength={12} required className={inputCls} value={n1} onChange={(e) => setN1(e.target.value)} /></label>
        <label className="block text-sm font-semibold">Repeat new password<input type="password" autoComplete="new-password" required className={inputCls} value={n2} onChange={(e) => setN2(e.target.value)} /></label>
        <button className={btnDark} disabled={busy}>Change password</button>
      </form>
      <hr className="my-6 border-stone/40" />
      <button type="button" className={btnSm} onClick={async () => { if (await ask('Sign out on every device?', 'Including this one.', 'Sign out')) { await run(() => signOutEverywhere()); router.push('/admin/login'); } }}>Sign out everywhere</button>
      {dialog}
    </Card>
  );
}
