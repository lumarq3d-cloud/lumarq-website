'use client';
import { useActionState } from 'react';
import { setNewPassword } from '../actions-auth';
import { AuthCard } from '@/components/admin/AuthCard';
export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(setNewPassword, undefined);
  const f = 'mt-1 h-12 w-full border border-stone bg-white px-3';
  return (
    <AuthCard title="Choose a new password">
      <form action={action} className="mt-6 space-y-4">
        <div><label htmlFor="pw" className="text-sm font-semibold">New password</label><input id="pw" name="password" type="password" minLength={12} required autoComplete="new-password" className={f} /><p className="mt-1 text-xs text-graphite">At least 12 characters. A short phrase is easiest to remember.</p></div>
        <div><label htmlFor="pw2" className="text-sm font-semibold">Repeat password</label><input id="pw2" name="confirm" type="password" required autoComplete="new-password" className={f} /></div>
        {state?.error && <p role="alert" className="text-sm text-[#8a2b2b]">{state.error}</p>}
        <button className="btn btn-primary w-full" disabled={pending}>Save password</button>
      </form>
    </AuthCard>
  );
}
