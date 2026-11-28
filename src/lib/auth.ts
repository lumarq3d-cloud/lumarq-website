import 'server-only';
import { redirect } from 'next/navigation';
import { sessionClient } from '@/lib/supabase/server';

export type AdminContext = {
  supabase: Awaited<ReturnType<typeof sessionClient>>;
  userId: string;
  email: string;
  role: 'owner' | 'editor';
};

// Server-side authorisation. Every dashboard page and every admin action calls this.
// It verifies the session with Supabase Auth (getUser contacts the auth server, so a forged
// cookie fails) and then checks the admin_profiles table.
export async function getAdmin(): Promise<AdminContext | null> {
  const supabase = await sessionClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await supabase
    .from('admin_profiles')
    .select('role,email')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (!profile) return null;
  return { supabase, userId: data.user.id, email: profile.email, role: profile.role };
}

export async function requireAdmin(): Promise<AdminContext> {
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}

// For server actions: throw instead of redirecting so the client gets a clear error.
export async function assertAdmin(): Promise<AdminContext> {
  const admin = await getAdmin();
  if (!admin) throw new Error('Not authorised. Please sign in again.');
  return admin;
}
