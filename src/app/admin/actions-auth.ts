'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { sessionClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/supabase/service';
import { clientIp, hashKey } from '@/lib/security';
import { publicEnv } from '@/lib/env';

export type AuthState = { error?: string; message?: string } | undefined;
const MAX_FAILS = 5, WINDOW_MIN = 15;

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ email: z.email(), password: z.string().min(1).max(200) }).safeParse({ email: String(form.get('email') || '').trim().toLowerCase(), password: form.get('password') });
  if (!parsed.success) return { error: 'Enter your email and password.' };
  const { email, password } = parsed.data;
  const ip = await clientIp();
  const svc = serviceClient();
  const keys = [hashKey(`login:email:${email}`), hashKey(`login:ip:${ip}`)];
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const fails = async (k: string) => (await svc.from('login_attempts').select('*', { count: 'exact', head: true }).eq('key_hash', k).eq('success', false).gte('created_at', since)).count ?? 0;
  // Per account: 5 failures in 15 minutes. Per network address: 20 (offices may share one address).
  if ((await fails(keys[0])) >= MAX_FAILS || (await fails(keys[1])) >= MAX_FAILS * 4) return { error: `Too many failed attempts. Please wait ${WINDOW_MIN} minutes or reset your password.` };

  const supabase = await sessionClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  const record = (success: boolean) => svc.from('login_attempts').insert(keys.map((key_hash) => ({ key_hash, success })));
  if (error || !data.user) { await record(false); return { error: 'Email or password is incorrect.' }; }
  const { data: profile } = await supabase.from('admin_profiles').select('user_id').eq('user_id', data.user.id).maybeSingle();
  if (!profile) { await supabase.auth.signOut(); await record(false); return { error: 'This account does not have dashboard access.' }; }
  await record(true);
  await supabase.from('activity_logs').insert({ actor_id: data.user.id, actor_email: email, action: 'signed in', entity_type: 'session' });
  redirect('/admin');
}

export async function signOut() {
  const supabase = await sessionClient();
  await supabase.auth.signOut();
  redirect('/admin/login');
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get('email') || '').trim().toLowerCase();
  if (!z.email().safeParse(email).success) return { error: 'Enter a valid email address.' };
  const ip = await clientIp();
  const svc = serviceClient();
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await svc.from('login_attempts').select('*', { count: 'exact', head: true }).eq('key_hash', hashKey(`reset:${ip}`)).gte('created_at', since);
  if ((count ?? 0) < 5) {
    await svc.from('login_attempts').insert({ key_hash: hashKey(`reset:${ip}`), success: true });
    const supabase = await sessionClient();
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${publicEnv.siteUrl}/admin/auth/callback?next=/admin/reset-password` });
  }
  // Same answer whether or not the address exists, so the form cannot be used to discover accounts.
  return { message: 'If that address belongs to an administrator, a reset link is on its way. Check your inbox.' };
}

export async function setNewPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = String(form.get('password') || '');
  const confirm = String(form.get('confirm') || '');
  if (password.length < 12) return { error: 'Use at least 12 characters.' };
  if (password !== confirm) return { error: 'The two passwords do not match.' };
  const supabase = await sessionClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { error: 'Your reset link has expired. Request a new one.' };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  await supabase.from('activity_logs').insert({ actor_id: u.user.id, actor_email: u.user.email, action: 'changed password', entity_type: 'security' });
  redirect('/admin?password=updated');
}
