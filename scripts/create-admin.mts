// Secure bootstrap for the first (or another) administrator.
//   npm run admin:create -- Lumarq.3d@gmail.com
// Creates the Auth user without any password, grants dashboard access, and prints a one-time
// link (valid ~1 hour) where the owner chooses their own password. No password is generated or stored here.
import { createClient } from '@supabase/supabase-js';

const email = (process.argv[2] || '').trim().toLowerCase();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error('Usage: npm run admin:create -- owner@example.com'); process.exit(1); }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, site = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
if (!url || !key || !site) { console.error('Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SITE_URL (e.g. with --env-file).'); process.exit(1); }
const db = createClient(url, key, { auth: { persistSession: false } });

let userId: string | undefined;
for (let page = 1; !userId; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
  if (data.users.length < 200) break;
}
if (!userId) {
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  userId = data.user.id;
  console.log(`Created Auth user ${email}`);
}
const { error: pErr } = await db.from('admin_profiles').upsert({ user_id: userId, email, role: 'owner' });
if (pErr) throw pErr;
const { data: link, error: lErr } = await db.auth.admin.generateLink({ type: 'recovery', email });
if (lErr) throw lErr;
console.log(`\n${email} is an administrator.\nOpen this one-time link to choose a password (it expires soon and works once):\n\n  ${site}/admin/auth/confirm?token_hash=${link.properties.hashed_token}&type=recovery\n`);
