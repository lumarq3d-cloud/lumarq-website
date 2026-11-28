import 'server-only';
// Minimal Google Drive REST client (OAuth 2.0 + Drive v3), no SDK needed.
// Scope is drive.file: LUMARQ can only see and change the files and folders it created.
import { driveEnv, publicEnv } from '@/lib/env';

// Overridable only for automated tests against a local fake; production uses Google.
const OAUTH = process.env.GOOGLE_OAUTH_BASE || 'https://oauth2.googleapis.com';
const ACCOUNTS = process.env.GOOGLE_ACCOUNTS_BASE || 'https://accounts.google.com';
const API = process.env.GOOGLE_API_BASE || 'https://www.googleapis.com';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDER = 'application/vnd.google-apps.folder';

export const redirectUri = () => `${publicEnv.siteUrl}/api/admin/drive/callback`;

export function authUrl(state: string) {
  const { clientId } = driveEnv();
  const p = new URLSearchParams({ client_id: clientId!, redirect_uri: redirectUri(), response_type: 'code', scope: `${DRIVE_SCOPE} openid email`, access_type: 'offline', prompt: 'consent', state, include_granted_scopes: 'true' });
  return `${ACCOUNTS}/o/oauth2/v2/auth?${p}`;
}

async function token(body: Record<string, string>) {
  const { clientId, clientSecret } = driveEnv();
  const res = await fetch(`${OAUTH}/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId!, client_secret: clientSecret!, ...body }) });
  const json = await res.json();
  if (!res.ok) throw new Error(`Google sign-in failed: ${json.error_description || json.error || res.status}`);
  return json as { access_token: string; refresh_token?: string; id_token?: string; scope?: string };
}

export async function exchangeCode(code: string) {
  const t = await token({ code, grant_type: 'authorization_code', redirect_uri: redirectUri() });
  let email: string | null = null;
  if (t.id_token) { try { email = JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url').toString()).email ?? null; } catch { /* ignore */ } }
  return { ...t, email };
}

export const accessToken = async (refreshToken: string) => (await token({ refresh_token: refreshToken, grant_type: 'refresh_token' })).access_token;

export class Drive {
  constructor(private token: string) {}
  private async call(path: string, init: RequestInit = {}) {
    const res = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${this.token}`, ...(init.headers || {}) } });
    if (!res.ok) throw new Error(`Google Drive error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res;
  }
  async findFolder(name: string, parent?: string) {
    const q = [`name = '${name.replace(/'/g, "\\'")}'`, `mimeType = '${FOLDER}'`, 'trashed = false', parent ? `'${parent}' in parents` : `'root' in parents`].join(' and ');
    const r = await (await this.call(`/drive/v3/files?${new URLSearchParams({ q, fields: 'files(id,name)', spaces: 'drive' })}`)).json();
    return (r.files?.[0]?.id as string) || null;
  }
  async folder(name: string, parent?: string) {
    const found = await this.findFolder(name, parent);
    if (found) return found;
    const r = await (await this.call('/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER, parents: parent ? [parent] : undefined }) })).json();
    return r.id as string;
  }
  async exists(fileId: string) {
    try { const r = await (await this.call(`/drive/v3/files/${fileId}?fields=id,trashed`)).json(); return !r.trashed; } catch { return false; }
  }
  // Creates a file, or replaces the content of an existing one. Resumable upload works for any size.
  async upload(name: string, mime: string, data: Buffer | Uint8Array, parent: string, existingId?: string | null) {
    const meta = existingId ? {} : { name, parents: [parent] };
    const init = await this.call(`/upload/drive/v3/files${existingId ? `/${existingId}` : ''}?uploadType=resumable&fields=id`, {
      method: existingId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(data.length) }, body: JSON.stringify(meta),
    });
    const location = init.headers.get('location');
    if (!location) throw new Error('Google Drive did not return an upload address.');
    const res = await fetch(location, { method: 'PUT', headers: { 'Content-Type': mime, 'Content-Length': String(data.length) }, body: new Uint8Array(data) });
    if (!res.ok) throw new Error(`Google Drive upload failed ${res.status}`);
    return (await res.json()).id as string;
  }
}

export const FOLDER_TREE = [
  'Products', 'Product-Photography', 'Original-STL', 'Optimised-3D-Models', 'Product-Specifications',
  'Brand-Assets', 'Database-Backups', 'Website-Backups', 'Catalogue-Exports',
] as const;
export const PRODUCT_SUBFOLDERS = ['Pendant-Lamps', 'Wall-Lamps', 'Ceiling-Lamps', 'Table-Lamps', 'Floor-Lamps'];
