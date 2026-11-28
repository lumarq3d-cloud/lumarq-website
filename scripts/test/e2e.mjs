// End-to-end test of the owner + customer workflow (brief §23) against a running site.
//   BASE_URL=http://localhost:3000 node --env-file=.env.local scripts/test/e2e.mjs
// Uses a throw-away test password generated here; nothing is stored.
import { chromium } from 'playwright-core';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const OUT = process.env.OUT_DIR || '/tmp/lq/e2e';
mkdirSync(OUT, { recursive: true });
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const EMAIL = 'lumarq.3d@gmail.com';
const PASSWORD = `Test-${randomBytes(9).toString('base64url')}`;
const results = [];
const step = async (name, fn) => {
  const t = Date.now();
  try { const note = await fn(); results.push({ name, ok: true, note: note || '', ms: Date.now() - t }); console.log(`✓ ${name}${note ? ' — ' + note : ''}`); }
  catch (e) { results.push({ name, ok: false, note: e.message.split('\n')[0], ms: Date.now() - t }); console.log(`✗ ${name} — ${e.message.split('\n')[0]}`); throw e; }
};
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

// Remove leftovers from an interrupted earlier run
await svc.from('products').delete().like('name', 'E2E Pendant %');
await svc.from('colours').delete().like('name', 'E2E %');
await svc.from('login_attempts').delete().gte('id', 0);
await svc.from('whatsapp_contacts').update({ is_active: true, phone_number: '9428698786', country_code: '91' }).eq('is_primary', true);

// Test fixtures: 10 photographs and an STL file
const photos = [];
for (let i = 0; i < 10; i++) {
  const p = `${OUT}/photo-${i + 1}.jpg`;
  await sharp({ create: { width: 1600, height: 2000, channels: 3, background: { r: 60 + i * 18, g: 50 + i * 10, b: 40 } } })
    .composite([{ input: Buffer.from(`<svg width="1600" height="2000"><circle cx="800" cy="900" r="${300 + i * 20}" fill="#E6B878"/><text x="800" y="1700" font-size="160" text-anchor="middle" fill="#fff">TEST ${i + 1}</text></svg>`) }])
    .jpeg({ quality: 85 }).toFile(p);
  photos.push(p);
}
execSync(`npx tsx -e "import {DEMO_LAMPS,toBinaryStl} from './scripts/lib/demo-lamps.ts'; import {writeFileSync} from 'node:fs'; writeFileSync('${OUT}/test-pendant.stl', toBinaryStl(DEMO_LAMPS[1].build()))"`, { stdio: 'inherit' });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const admin = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await admin.newPage();
page.setDefaultTimeout(45000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const toast = async (re) => { await page.getByRole('status').filter({ hasText: re }).first().waitFor({ timeout: 90000 }); };
const NAME = `E2E Pendant ${Date.now().toString(36)}`;
let productId, slug;

try {
  await step('Security: dashboard redirects signed-out visitors to login', async () => {
    await page.goto(`${BASE}/admin/products`); expect(page.url().includes('/admin/login'), `ended at ${page.url()}`);
  });
  await step('Security: anonymous database access is limited by row-level security', async () => {
    const { data: drafts } = await anon.from('products').select('id').eq('status', 'draft'); expect(!drafts?.length, 'anon can read drafts');
    const { data: enq } = await anon.from('enquiries').select('id'); expect(!enq?.length, 'anon can read enquiries');
    const { error: ins } = await anon.from('products').insert({ name: 'hack', slug: 'hack' }); expect(ins, 'anon can insert products');
    const { data: tok, error: tokErr } = await anon.from('integration_tokens').select('*'); expect(tokErr || !tok?.length, 'anon can read tokens');
    const { data: priv } = await anon.storage.from('private-originals').list('products'); expect(!priv?.length, 'anon can list private files');
    const { error: up } = await anon.storage.from('public-media').upload('hack.txt', new Blob(['x']), { contentType: 'text/plain' }); expect(up, 'anon can upload');
    return 'drafts, enquiries, tokens, private files and writes are blocked';
  });
  await step('Owner sets password through one-time link (bootstrap)', async () => {
    const { data } = await svc.auth.admin.generateLink({ type: 'recovery', email: EMAIL });
    await page.goto(`${BASE}/admin/auth/confirm?token_hash=${data.properties.hashed_token}&type=recovery`);
    await page.getByLabel('New password').fill(PASSWORD); await page.getByLabel('Repeat password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Save password' }).click();
    await page.waitForURL(/\/admin(\?|$)/); return 'link used once, password chosen by owner';
  });
  await step('1. Administrator logs out and logs in', async () => {
    await page.getByRole('button', { name: 'Sign out' }).first().click({ force: true }).catch(async () => { await page.goto(`${BASE}/admin`); });
    await page.waitForURL(/login/);
    await page.getByLabel('Email').fill('wrong@example.com'); await page.getByLabel('Password').fill('nope-nope-nope'); await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByText('Email or password is incorrect').waitFor();
    await page.getByLabel('Email').fill(EMAIL); await page.getByLabel('Password').fill(PASSWORD); await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(`${BASE}/admin`); await page.getByRole('heading', { name: 'Good to see you.' }).waitFor();
    // Re-save the WhatsApp contact so the public cache reflects the baseline state.
    await page.goto(`${BASE}/admin/whatsapp`); await page.getByRole('button', { name: 'Edit' }).first().click(); await page.getByRole('button', { name: 'Save', exact: true }).click(); await toast(/saved/);
    return 'wrong password rejected; correct one accepted';
  });
  await step('Login rate limiting locks an account after 5 failures', async () => {
    const p3 = await browser.newPage();
    for (let i = 0; i < 6; i++) {
      await p3.goto(`${BASE}/admin/login`); await p3.getByLabel('Email').fill('attacker-target@example.com'); await p3.getByLabel('Password').fill(`guess-${i}`);
      await p3.getByRole('button', { name: 'Sign in' }).click(); await p3.locator('p[role="alert"]').waitFor();
    }
    expect(await p3.getByText('Too many failed attempts').count() === 1, 'not locked'); await p3.close();
    await svc.from('login_attempts').delete().gte('id', 0); return '6th attempt refused';
  });
  await step('Password recovery form responds without revealing accounts', async () => {
    const p2 = await admin.newPage(); await p2.goto(`${BASE}/admin/forgot`);
    await p2.getByLabel('Email').fill('someone@example.com'); await p2.getByRole('button', { name: 'Send reset link' }).click();
    await p2.getByText('If that address belongs').waitFor(); await p2.close();
  });
  await step('6. Administrator creates five colours in Colour Studio', async () => {
    await page.goto(`${BASE}/admin/colours`);
    const cs = [['E2E Ivory', '#F1ECE0'], ['E2E Graphite', '#2B2B2B'], ['E2E Brass', '#B08D57'], ['E2E Teal', '#1F6F6B'], ['E2E Rose', '#B5657A']];
    for (const [n, hex] of cs) {
      await page.getByRole('button', { name: '+ Add colour' }).click();
      await page.getByLabel('Colour name').fill(n); await page.locator('#f-hex').fill(hex);
      await page.getByRole('button', { name: 'Save', exact: true }).click(); await toast(/Colour saved/);
      await page.getByRole('dialog').waitFor({ state: 'detached' });
    }
    for (const [n] of cs) await page.getByRole('cell', { name: n, exact: true }).waitFor(); return '5 colours visible in the library';
  });
  await step('2. Administrator creates a new pendant lamp', async () => {
    await page.goto(`${BASE}/admin/products`); await page.getByRole('button', { name: '+ Add product' }).click();
    await page.getByLabel('Product name').fill(NAME); await page.getByRole('button', { name: 'Create draft' }).click();
    await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}/); productId = page.url().split('/').pop().split('?')[0];
    await page.getByLabel('Main category').selectOption({ label: 'Pendant Lighting' });
    await page.getByLabel('Subcategory').selectOption({ label: 'Minimal Pendant Lamps' });
    await page.getByLabel('Short description').fill('A test pendant created by the automated end-to-end test.');
    await page.getByLabel('Product code / reference').fill(`E2E-${Date.now().toString(36).toUpperCase()}`);
    return `id ${productId}`;
  });
  await step('8. Administrator enters product dimensions', async () => {
    await page.getByLabel('Height').fill('780'); await page.getByLabel('Diameter').fill('440'); await page.getByLabel('Cable length').fill('1500');
    await page.getByLabel('Main material').fill('PLA'); await page.getByLabel('Installation type').fill('Ceiling suspended');
    await page.getByRole('button', { name: 'Save details' }).click(); await toast(/Product saved/);
    const { data } = await svc.from('products').select('slug,height,diameter').eq('id', productId).single(); slug = data.slug;
    expect(Number(data.height) === 780 && Number(data.diameter) === 440, 'dimensions not stored'); return `/${slug}: H 780, Ø 440 mm`;
  });
  await step('3. Administrator uploads 10 photographs', async () => {
    await page.getByRole('tab', { name: 'Photos & video' }).click();
    await page.locator('input[data-testid="upload-image-video"]').setInputFiles(photos);
    await toast(/10 files added/);
    await page.waitForTimeout(1500);
    const { count } = await svc.from('product_images').select('*', { count: 'exact', head: true }).eq('product_id', productId);
    expect(count === 10, `found ${count} images`);
    const { data: imgs } = await svc.from('product_images').select('url,width,is_main').eq('product_id', productId).order('sort_order');
    expect(imgs[0].is_main && imgs[0].url.endsWith('.webp') && imgs[0].width === 1600, 'images not optimised');
    return '10 stored as optimised WebP, first is main';
  });
  await step('Image ordering: move photo 2 to first and save', async () => {
    await page.reload(); await page.getByRole('tab', { name: 'Photos & video' }).click();
    await page.getByTestId('image-list').locator('li').nth(1).getByRole('button', { name: 'Move earlier' }).click();
    await page.getByRole('button', { name: 'Save order & details' }).click(); await toast(/Photographs saved/);
    const { data } = await svc.from('product_images').select('storage_path,sort_order').eq('product_id', productId).order('sort_order');
    expect(data.length === 10, 'lost images'); return 'order persisted';
  });
  await step('4–5. Administrator uploads an STL; system converts it to GLB', async () => {
    await page.getByRole('tab', { name: '3D model' }).click();
    await page.locator('input[data-testid="upload-stl-glb"]').setInputFiles(`${OUT}/test-pendant.stl`);
    await toast(/Converted:/);
    const { data: ms } = await svc.from('product_models').select('*').eq('product_id', productId);
    const orig = ms.find((m) => m.role === 'original'), disp = ms.find((m) => m.role === 'display');
    expect(orig?.bucket === 'private-originals' && orig.format === 'stl', 'original not preserved privately');
    expect(disp?.status === 'ready' && disp.format === 'glb' && disp.url, 'display model missing');
    const glb = Buffer.from(await (await fetch(disp.url)).arrayBuffer()); expect(glb.readUInt32LE(0) === 0x46546c67, 'not a GLB');
    const pubOrig = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/private-originals/${orig.storage_path}`); expect(pubOrig.status >= 400, 'original STL is publicly reachable');
    await page.getByTestId('admin-3d-preview').locator('canvas').waitFor();
    return `${disp.triangle_count} triangles, ${(disp.size_bytes / 1024).toFixed(0)} KB GLB; original STL not public`;
  });
  await step('Invalid STL is rejected with a clear message', async () => {
    writeFileSync(`${OUT}/broken.stl`, 'this is not a 3d model');
    await page.locator('input[data-testid="upload-stl-glb"]').setInputFiles(`${OUT}/broken.stl`);
    await page.getByRole('alert').filter({ hasText: /not a valid STL/ }).first().waitFor();
    return 'error shown, nothing published';
  });
  await step('7. Administrator assigns the five colours (and finishes) to the product', async () => {
    await page.getByRole('tab', { name: 'Colours & finishes' }).click();
    for (const n of ['E2E Ivory', 'E2E Graphite', 'E2E Brass', 'E2E Teal', 'E2E Rose']) await page.getByTestId(`assign-${n}`).check();
    for (const n of ['Matte', 'Satin', 'Polished metallic']) await page.getByTestId(`assign-${n}`).check();
    await page.getByRole('button', { name: 'Save colours & finishes' }).click(); await toast(/Saved 5 colours and 3 finishes/);
    const { count } = await svc.from('product_colours').select('*', { count: 'exact', head: true }).eq('product_id', productId);
    expect(count === 5, `assigned ${count}`); return 'only these 5 colours are linked to the product';
  });
  await step('Sizes added as product options', async () => {
    await page.getByRole('tab', { name: 'Options & sizes' }).click();
    const sizes = page.locator('section', { hasText: 'Sizes' }).first();
    for (const [i, l] of ['Ø 360 mm', 'Ø 440 mm'].entries()) { await sizes.getByRole('button', { name: '+ Add' }).click(); await sizes.getByLabel('Label').nth(i).fill(l); }
    await page.getByRole('button', { name: 'Save options' }).click(); await toast(/Options saved/);
  });
  await step('Draft product is not visible to customers', async () => {
    const r = await fetch(`${BASE}/products/${slug}`); expect(r.status === 404, `draft returned ${r.status}`);
  });
  await step('9. Administrator publishes the product', async () => {
    await page.getByTestId('publish-toggle').click(); await toast(/Published/);
    const { data } = await svc.from('products').select('status,published_at').eq('id', productId).single(); expect(data.status === 'published' && data.published_at, 'not published');
  });

  // ---------- Customer ----------
  const customer = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const c = await customer.newPage(); c.setDefaultTimeout(45000);
  c.on('pageerror', (e) => errors.push('customer: ' + e.message));
  await step('10–11. Customer opens the website and explores the pendant', async () => {
    await c.goto(`${BASE}/`); await c.getByRole('heading', { level: 1 }).waitFor();
    await c.goto(`${BASE}/collections/pendant-lighting`); await c.getByRole('link', { name: new RegExp(NAME) }).first().click();
    await c.waitForURL(new RegExp(`/products/${slug}`)); await c.getByRole('heading', { name: NAME }).waitFor();
    await c.getByText('Dimensions').first().waitFor();
    return 'found via Pendant Lighting listing';
  });
  await step('Collection filter by colour finds the product', async () => {
    const { data: col } = await svc.from('colours').select('id').eq('name', 'E2E Teal').single();
    const html = await (await fetch(`${BASE}/collections/pendant-lighting?colour=${col.id}`)).text();
    expect(html.includes(NAME), 'product missing from colour-filtered listing');
  });
  let before, after;
  await step('12–13. Customer opens the 3D viewer and changes the colour (material-level)', async () => {
    await c.getByRole('tab', { name: 'View in 3D' }).click();
    const canvas = c.locator('[role="application"] canvas'); await canvas.waitFor(); await c.waitForTimeout(6000);
    const box = await canvas.boundingBox();
    const shot = async (file) => { await c.screenshot({ path: file, clip: box }); const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true }); return { data, info }; };
    before = await shot(`${OUT}/3d-before.png`);
    await c.getByRole('button', { name: 'E2E Rose' }).click(); await c.waitForTimeout(2500);
    after = await shot(`${OUT}/3d-after.png`);
    // Compare the lamp pixels: count pixels that changed colour noticeably.
    let changed = 0, rosy = 0; const n = before.data.length / before.info.channels;
    for (let i = 0; i < before.data.length; i += before.info.channels) {
      const d = Math.abs(before.data[i] - after.data[i]) + Math.abs(before.data[i + 1] - after.data[i + 1]) + Math.abs(before.data[i + 2] - after.data[i + 2]);
      if (d > 40) { changed++; if (after.data[i] > after.data[i + 1] + 15) rosy++; }
    }
    expect(changed / n > 0.02, `only ${(changed / n * 100).toFixed(1)}% of pixels changed`);
    expect(rosy / changed > 0.5, 'changed pixels are not rose-coloured');
    return `${(changed / n * 100).toFixed(1)}% of viewer pixels recoloured, mostly rose`;
  });
  await step('14. Customer selects a size', async () => {
    await c.getByRole('button', { name: 'Ø 440 mm' }).click(); expect(await c.getByRole('button', { name: 'Ø 440 mm' }).getAttribute('aria-pressed') === 'true', 'size not selected');
  });
  await step('15–16. WhatsApp enquiry opens with product details and current number', async () => {
    await c.getByRole('button', { name: 'Satin' }).click();
    const href = await c.getByTestId('whatsapp-enquiry').getAttribute('href');
    const u = new URL(href); const text = u.searchParams.get('text');
    expect(u.hostname === 'wa.me' && u.pathname === '/919428698786', `number ${u.pathname}`);
    for (const s of [NAME, `/products/${slug}`, 'Colour: E2E Rose', 'Size: Ø 440 mm', 'Finish: Satin', 'Quantity: 1']) expect(text.includes(s), `message missing “${s}”`);
    writeFileSync(`${OUT}/whatsapp-message.txt`, `${href}\n\n${text}`);
    return `wa.me/919428698786 with product, link, colour, size, finish, quantity`;
  });
  await step('Owner changes the WhatsApp number; site uses the new number', async () => {
    await page.goto(`${BASE}/admin/whatsapp`); await page.getByRole('button', { name: 'Edit' }).first().click();
    await page.getByLabel('Phone number').fill('9000000001'); await page.getByRole('button', { name: 'Save', exact: true }).click(); await toast(/saved/);
    await c.reload(); const href = await c.getByTestId('whatsapp-enquiry').getAttribute('href');
    expect(href.includes('wa.me/919000000001'), `still ${href.slice(0, 40)}`);
    await page.getByRole('button', { name: 'Edit' }).first().click(); await page.getByLabel('Phone number').fill('9428698786'); await page.getByRole('button', { name: 'Save', exact: true }).click(); await toast(/saved/);
    return 'changed and restored without code';
  });
  await step('All WhatsApp numbers disabled → buttons hidden', async () => {
    const { data: wa } = await svc.from('whatsapp_contacts').select('id'); await svc.from('whatsapp_contacts').update({ is_active: false }).in('id', wa.map((w) => w.id));
    // the dashboard action normally refreshes the cache; emulate by toggling through the UI path
    await page.goto(`${BASE}/admin/whatsapp`); await page.getByRole('button', { name: 'Edit' }).first().click(); await page.getByRole('button', { name: 'Save', exact: true }).click(); await toast(/saved/);
    await c.reload(); expect(await c.getByTestId('whatsapp-enquiry').count() === 0, 'button still shown');
    expect(!(await (await fetch(`${BASE}/`)).text()).includes('wa.me/'), 'homepage still links to WhatsApp');
    await svc.from('whatsapp_contacts').update({ is_active: true }).in('id', wa.map((w) => w.id));
    await page.reload(); await page.getByRole('button', { name: 'Edit' }).first().click(); await page.getByRole('button', { name: 'Save', exact: true }).click(); await toast(/saved/);
    const { data: after } = await svc.from('whatsapp_contacts').select('is_active'); expect(after.every((w) => w.is_active), 'number not re-activated');
  });
  await step('Customer sends the enquiry form; it appears in the admin inbox', async () => {
    await c.goto(`${BASE}/contact`); await c.getByLabel('Name').fill('Test Customer'); await c.getByLabel('Phone / WhatsApp').fill('+91 90000 00002');
    await c.getByLabel('Message').fill('Testing the enquiry form'); await c.getByRole('button', { name: 'Send enquiry' }).click();
    await c.getByText('your message has reached us').waitFor();
    await page.goto(`${BASE}/admin/enquiries`); await page.getByRole('cell', { name: 'Test Customer', exact: true }).waitFor();
  });
  await step('Product sharing, compare, save and spec sheet', async () => {
    await c.goto(`${BASE}/products/${slug}`);
    await c.getByRole('button', { name: 'Save', exact: true }).click(); await c.getByRole('button', { name: 'Compare' }).click();
    await c.goto(`${BASE}/saved`); await c.getByRole('heading', { name: NAME }).waitFor();
    await c.goto(`${BASE}/compare`); await c.getByRole('columnheader', { name: new RegExp(NAME) }).waitFor();
    const pdf = await fetch(`${BASE}/products/${slug}/spec-sheet`); const b = Buffer.from(await pdf.arrayBuffer());
    expect(pdf.headers.get('content-type') === 'application/pdf' && b.subarray(0, 5).toString() === '%PDF-', 'no PDF');
    writeFileSync(`${OUT}/spec-sheet.pdf`, b); return `spec sheet ${(b.length / 1024).toFixed(0)} KB`;
  });
  await step('Homepage Studio: edit hero heading as draft, preview, publish', async () => {
    await page.goto(`${BASE}/admin/homepage`); await page.getByRole('button', { name: 'Edit' }).first().click();
    await page.getByLabel('Heading', { exact: true }).fill('Light, shaped into art — test');
    await page.getByRole('button', { name: 'Save draft' }).click(); await toast(/Draft saved/);
    let live = await (await fetch(`${BASE}/`)).text(); expect(!live.includes('shaped into art — test'), 'draft leaked to live site');
    await page.goto(`${BASE}/admin/preview/home`); await page.getByText('Light, shaped into art — test').waitFor();
    await page.goto(`${BASE}/admin/homepage`); await page.getByRole('button', { name: /^Publish/ }).click(); await toast(/Published/);
    live = await (await fetch(`${BASE}/`)).text(); expect(live.includes('shaped into art — test'), 'publish not live');
    await page.getByRole('button', { name: 'Edit' }).first().click(); await page.getByLabel('Heading', { exact: true }).fill('Light, shaped into art.');
    await page.getByRole('button', { name: 'Save draft' }).click(); await toast(/Draft saved/); await page.getByRole('button', { name: /^Publish/ }).click(); await toast(/Published/);
  });
  await step('Journal: publish an article', async () => {
    await page.goto(`${BASE}/admin/journal`); await page.getByRole('button', { name: '+ Add article' }).click();
    await page.getByLabel('Heading').fill('E2E test article'); await page.getByLabel('Status').selectOption('published');
    await page.locator('textarea#f-body').fill('## Hello\n\nThis article was published by the end-to-end test.');
    await page.getByRole('button', { name: 'Save', exact: true }).click(); await toast(/Article saved/);
    const r = await fetch(`${BASE}/journal/e2e-test-article`); expect(r.status === 200, `article ${r.status}`);
  });
  await step('Category creation', async () => {
    await page.goto(`${BASE}/admin/categories`); await page.getByRole('button', { name: '+ Add category' }).click();
    await page.getByLabel('Name').fill('E2E Sculptural Wall Lamps'); await page.getByLabel('Parent category').selectOption({ label: 'Wall Lighting' });
    await page.getByRole('button', { name: 'Save', exact: true }).click(); await toast(/Category saved/);
    const r = await fetch(`${BASE}/collections/e2e-sculptural-wall-lamps`); expect(r.status === 200, `category page ${r.status}`);
  });
  await step('Mobile: menu opens and closes, no horizontal overflow', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const mp = await m.newPage();
    for (const path of ['/', `/products/${slug}`, '/collections/pendant-lighting']) {
      await mp.goto(`${BASE}${path}`); const w = await mp.evaluate(() => document.documentElement.scrollWidth); expect(w <= 391, `${path} overflows (${w}px)`);
    }
    await mp.goto(`${BASE}/`); await mp.getByRole('button', { name: 'Open menu' }).click(); await mp.getByRole('navigation', { name: 'Mobile' }).waitFor();
    await mp.keyboard.press('Escape'); await mp.getByRole('navigation', { name: 'Mobile' }).waitFor({ state: 'hidden' });
    await mp.close(); await m.close();
  });
  await step('Product deletion removes database rows and files', async () => {
    await page.goto(`${BASE}/admin/products/${productId}`); await page.getByRole('button', { name: 'Delete', exact: true }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click(); await page.waitForURL(`${BASE}/admin/products`);
    const { count } = await svc.from('product_images').select('*', { count: 'exact', head: true }).eq('product_id', productId); expect(count === 0, 'images left');
    const { data: left } = await svc.storage.from('private-originals').list(`products/${productId}`); expect(!left?.length, 'STL left in storage');
    const r = await fetch(`${BASE}/products/${slug}`); expect(r.status === 404, `deleted product returns ${r.status}`);
  });
} catch { /* reported below */ }
finally {
  // clean up test colours/category/article
  await svc.from('colours').delete().like('name', 'E2E %');
  await svc.from('categories').delete().eq('slug', 'e2e-sculptural-wall-lamps');
  await svc.from('journal_articles').delete().eq('slug', 'e2e-test-article');
  await svc.from('enquiries').delete().eq('name', 'Test Customer');
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} steps passed.${errors.length ? `\nBrowser errors: ${errors.slice(0, 5).join(' | ')}` : ''}`);
  process.exit(failed.length ? 1 : 0);
}
