import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { publicEnv } from '@/lib/env';

// Cookie-free client for public pages: reads only what row-level security allows visitors
// to see (published products, enabled content). Safe to use inside cached/ISR renders.
export function publicClient() {
  return createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, next: { revalidate: 60, tags: ['content'] } } as RequestInit) },
  });
}
