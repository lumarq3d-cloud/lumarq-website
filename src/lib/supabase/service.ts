import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { publicEnv, serverEnv } from '@/lib/env';

// Service-role client: bypasses row-level security. Server-only, used for enquiries,
// rate limiting, backups and 3D conversion bookkeeping. Never import from client code.
export function serviceClient() {
  return createClient(publicEnv.supabaseUrl, serverEnv().serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
