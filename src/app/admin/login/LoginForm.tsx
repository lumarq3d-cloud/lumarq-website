'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { signIn } from '../actions-auth';
export function LoginForm({ linkError }: { linkError?: boolean }) {
  const [state, action, pending] = useActionState(signIn, undefined);
  const f = 'mt-1 h-12 w-full border border-stone bg-white px-3';
  return (
    <form action={action} className="mt-6 space-y-4">
      {linkError && <p className="text-sm text-[#8a2b2b]">That link is invalid or has expired.</p>}
      <div><label htmlFor="email" className="text-sm font-semibold">Email</label><input id="email" name="email" type="email" autoComplete="username" required className={f} /></div>
      <div><label htmlFor="password" className="text-sm font-semibold">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required className={f} /></div>
      {state?.error && <p role="alert" className="text-sm text-[#8a2b2b]">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
      <Link href="/admin/forgot" className="block text-center text-sm underline">Forgot password?</Link>
    </form>
  );
}
