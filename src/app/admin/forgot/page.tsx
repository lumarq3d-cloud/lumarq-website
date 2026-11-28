'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { requestReset } from '../actions-auth';
import { AuthCard } from '@/components/admin/AuthCard';
export default function ForgotPage() {
  const [state, action, pending] = useActionState(requestReset, undefined);
  return (
    <AuthCard title="Reset your password">
      {state?.message ? <p className="mt-6 text-sm" role="status">{state.message}</p> : (
        <form action={action} className="mt-6 space-y-4">
          <div><label htmlFor="email" className="text-sm font-semibold">Email</label><input id="email" name="email" type="email" required autoComplete="username" className="mt-1 h-12 w-full border border-stone bg-white px-3" /></div>
          {state?.error && <p role="alert" className="text-sm text-[#8a2b2b]">{state.error}</p>}
          <button className="btn btn-primary w-full" disabled={pending}>Send reset link</button>
        </form>
      )}
      <Link href="/admin/login" className="mt-6 block text-center text-sm underline">Back to sign in</Link>
    </AuthCard>
  );
}
