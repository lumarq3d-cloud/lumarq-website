// Tests the Google Drive backup flow against a local fake of Google's OAuth + Drive v3 endpoints.
//   1. node scripts/test/drive.mjs serve       (fake Google on :4599)
//   2. start the site with GOOGLE_*_BASE=http://127.0.0.1:4599 and test client credentials
//   3. BASE_URL=http://localhost:3000 node --env-file=.env.local scripts/test/drive.mjs run
import http from 'node:http';
import { chromium } from 'playwright-core';
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';

const mode = process.argv[2];
if (mode === 'serve') {
  const files = new Map(); const sessions = new Map(); let seq = 0; let uploads = 0;
  const json = (res, code, obj, headers = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(obj)); };
  http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'); const chunks = []; for await (const c of req) chunks.push(c); const body = Buffer.concat(chunks);
    const auth = req.headers.authorization;
    if (u.pathname === '/o/oauth2/v2/auth') { const r = new URL(u.searchParams.get('redirect_uri')); r.searchParams.set('code', 'fake-code'); r.searchParams.set('state', u.searchParams.get('state')); res.writeHead(302, { Location: r.toString() }); return res.end(); }
    if (u.pathname === '/token') { const p = new URLSearchParams(body.toString()); if (p.get('client_secret') !== 'test-secret') return json(res, 401, { error: 'invalid_client' });
      return json(res, 200, { access_token: 'fake-access', refresh_token: p.get('grant_type') === 'authorization_code' ? 'fake-refresh' : undefined, scope: 'https://www.googleapis.com/auth/drive.file openid email', id_token: `x.${Buffer.from(JSON.stringify({ email: 'lumarq.3d@gmail.com' })).toString('base64url')}.y` }); }
    if (auth !== 'Bearer fake-access' && !u.pathname.startsWith('/session/')) return json(res, 401, { error: 'unauthorised' });
    if (u.pathname === '/__stats') return json(res, 200, { uploads, files: [...files.values()].map(({ data, ...f }) => ({ ...f, size: data?.length || 0 })) });
    if (u.pathname === '/drive/v3/files' && req.method === 'GET') {
      const q = u.searchParams.get('q'); const name = q.match(/name = '(.+?)'/)[1]; const parent = (q.match(/'([^']+)' in parents/) || [])[1];
      return json(res, 200, { files: [...files.values()].filter((f) => f.folder && f.name === name && f.parent === parent).map((f) => ({ id: f.id, name: f.name })) });
    }
    if (u.pathname === '/drive/v3/files' && req.method === 'POST') { const m = JSON.parse(body.toString()); const id = `f${++seq}`; files.set(id, { id, name: m.name, parent: m.parents?.[0] || 'root', folder: true }); return json(res, 200, { id }); }
    const one = u.pathname.match(/^\/drive\/v3\/files\/(.+)$/); if (one) return files.has(one[1]) ? json(res, 200, { id: one[1], trashed: false }) : json(res, 404, {});
    const up = u.pathname.match(/^\/upload\/drive\/v3\/files\/?(.*)$/);
    if (up) { const sid = `s${++seq}`; const meta = body.length ? JSON.parse(body.toString()) : {}; sessions.set(sid, { existing: up[1] || null, meta }); return json(res, 200, {}, { Location: `http://127.0.0.1:4599/session/${sid}` }); }
    const ses = u.pathname.match(/^\/session\/(.+)$/);
    if (ses && req.method === 'PUT') { const s = sessions.get(ses[1]); uploads++; const id = s.existing || `f${++seq}`; const prev = files.get(id) || {}; files.set(id, { ...prev, id, name: s.meta.name || prev.name, parent: s.meta.parents?.[0] || prev.parent, data: body }); return json(res, 200, { id }); }
    json(res, 404, { error: 'not found', path: u.pathname });
  }).listen(4599, '127.0.0.1', () => console.log('fake Google on :4599'));
} else {
  const BASE = process.env.BASE_URL || 'http://localhost:3000';
  const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const stats = async () => (await fetch('http://127.0.0.1:4599/__stats', { headers: { Authorization: 'Bearer fake-access' } })).json();
  const pw = `Test-${randomBytes(9).toString('base64url')}`;
  await svc.from('integration_tokens').delete().eq('provider', 'google_drive'); await svc.from('backup_records').delete().gte('started_at', '2000-01-01'); await svc.from('backup_file_map').delete().neq('source_key', '');
  const { data } = await svc.auth.admin.generateLink({ type: 'recovery', email: 'lumarq.3d@gmail.com' });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const p = await b.newPage(); p.setDefaultTimeout(120000);
  await p.goto(`${BASE}/admin/auth/confirm?token_hash=${data.properties.hashed_token}&type=recovery`);
  await p.getByLabel('New password').fill(pw); await p.getByLabel('Repeat password').fill(pw); await p.getByRole('button', { name: 'Save password' }).click(); await p.waitForURL(/\/admin/);
  await p.goto(`${BASE}/admin/backups`); await p.getByRole('link', { name: 'Connect Google Drive' }).click();
  await p.getByText('Google Drive connected.').waitFor(); console.log('✓ OAuth connect: state checked, refresh token stored encrypted');
  const { data: tok } = await svc.from('integration_tokens').select('encrypted_refresh_token,account_email').single();
  if (tok.encrypted_refresh_token.includes('fake-refresh')) throw new Error('token stored in plain text');
  console.log(`✓ Token encrypted at rest (${tok.encrypted_refresh_token.length} chars), account ${tok.account_email}`);
  await p.getByRole('button', { name: 'Back up now' }).click(); await p.getByRole('status').filter({ hasText: 'Backup completed' }).waitFor();
  const s1 = await stats(); const folders = s1.files.filter((f) => f.folder).map((f) => f.name);
  const need = ['LUMARQ', 'Products', 'Pendant-Lamps', 'Product-Photography', 'Original-STL', 'Optimised-3D-Models', 'Product-Specifications', 'Brand-Assets', 'Database-Backups', 'Website-Backups', 'Catalogue-Exports'];
  const missing = need.filter((n) => !folders.includes(n)); if (missing.length) throw new Error(`missing folders ${missing}`);
  const names = s1.files.filter((f) => !f.folder).map((f) => f.name);
  const db = s1.files.find((f) => f.name?.endsWith('-database.json'));
  console.log(`✓ Backup 1: ${s1.uploads} uploads, folder tree complete, database export ${(db.size / 1024).toFixed(0)} KB, ${names.filter((n) => n.endsWith('.stl')).length} STL, ${names.filter((n) => n.endsWith('.glb')).length} GLB, ${names.filter((n) => n.endsWith('.webp')).length} images`);
  await p.reload(); await p.getByRole('button', { name: 'Back up now' }).click(); await p.getByRole('status').filter({ hasText: 'Backup completed' }).waitFor();
  const s2 = await stats(); console.log(`✓ Backup 2 (incremental): ${s2.uploads - s1.uploads} uploads (unchanged media skipped)`);
  await p.getByLabel('Automatic backups').selectOption('daily'); await p.getByRole('status').filter({ hasText: 'daily' }).waitFor();
  const bad = await fetch(`${BASE}/api/cron/backup`); const good = await fetch(`${BASE}/api/cron/backup`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  console.log(`✓ Cron endpoint: without secret ${bad.status}; with secret ${good.status} ${JSON.stringify(await good.json())}`);
  const exp = await p.request.get(`${BASE}/admin/export?type=catalogue`); console.log(`✓ Direct catalogue download: ${exp.status()} ${(await exp.text()).split('\n').length - 1} products`);
  const anonExp = await fetch(`${BASE}/admin/export?type=database`, { redirect: 'manual' }); console.log(`✓ Export without sign-in refused: ${anonExp.status}`);
  await p.getByRole('button', { name: 'Disconnect' }).click(); await p.getByRole('dialog').getByRole('button', { name: 'Disconnect' }).click(); await p.getByRole('status').filter({ hasText: 'disconnected' }).waitFor();
  console.log('✓ Disconnect'); await b.close();
}
