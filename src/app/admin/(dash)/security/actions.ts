'use server';
import { assertAdmin } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import type { ActionResult } from '../actions';

export async function changePassword(current: string, next: string): Promise<ActionResult> {
  const admin = await assertAdmin();
  if (next.length < 12) return { ok: false, error: 'Use at least 12 characters.' };
  if (next === current) return { ok: false, error: 'Choose a different password.' };
  // Re-check the current password before allowing a change.
  const { error: authErr } = await admin.supabase.auth.signInWithPassword({ email: admin.email, password: current });
  if (authErr) return { ok: false, error: 'Your current password is incorrect.' };
  const { error } = await admin.supabase.auth.updateUser({ password: next });
  if (error) return { ok: false, error: error.message };
  await logActivity(admin, 'changed password', 'security');
  return { ok: true, message: 'Password changed.' };
}

export async function signOutEverywhere(): Promise<ActionResult> {
  const admin = await assertAdmin();
  await logActivity(admin, 'signed out all sessions', 'security');
  await admin.supabase.auth.signOut({ scope: 'global' });
  return { ok: true, message: 'Signed out on every device.' };
}
