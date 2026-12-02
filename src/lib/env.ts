// Centralised environment access. Server-only secrets are read lazily so a missing
// optional integration (e.g. Google Drive) never breaks the public website.
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

export const publicEnv = {
  supabaseUrl: required('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: required('NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
};

export function serverEnv() {
  return {
    serviceRoleKey: required('SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY),
    hashSalt: process.env.IP_HASH_SALT || 'lumarq-dev-salt',
  };
}

export function driveEnv() {
  // Trimmed: values pasted into a hosting dashboard often carry stray spaces or newlines.
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim();
  return { clientId, clientSecret, encryptionKey, configured: Boolean(clientId && clientSecret && encryptionKey) };
}
