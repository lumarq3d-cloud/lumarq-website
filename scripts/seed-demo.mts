// Seeds clearly-labelled DEMONSTRATION content so the site can be reviewed before real products exist.
//   npx tsx --env-file=.env.local scripts/seed-demo.mts
// Every product, article and collection created here has is_demo = true and every image lives under
// demo/ in storage. Remove it all from the dashboard (Overview → Remove demo content) before launch.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright-core';
import { DEMO_LAMPS, toBinaryStl } from './lib/demo-lamps';
import { convertStlToGlb } from '../src/lib/three/stl-to-glb';
import { optimiseImage, processStlModel, PRIVATE_BUCKET } from '../src/lib/media';
import { removeDemoContent } from '../src/lib/demo';

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const root = path.resolve(import.meta.dirname, '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

// Framing for each demo lamp (metres, glTF Y-up)
const FRAME: Record<string, { target: [number, number, number]; radius: number; elevation: number; scene: Record<string, unknown> }> = {
  aurel:   { target: [0, 0.13, 0], radius: 0.27, elevation: -8, scene: {} },
  tessel:  { target: [0, 0.15, 0], radius: 0.28, elevation: -6, scene: {} },
  halo:    { target: [0, 0, 0.04], radius: 0.2, elevation: 4, scene: { wall: 0, wallColor: '#E6E0D4' } },
  pleat:   { target: [0, 0.23, 0], radius: 0.27, elevation: 8, scene: { floor: 0 } },
  obelisk: { target: [0, 0.8, 0], radius: 0.86, elevation: 6, scene: { floor: 0 } },
  cirro:   { target: [0, -0.04, 0], radius: 0.27, elevation: -24, scene: { ceiling: 0.001, ceilingColor: '#E9E3D7' } },
};
const PLAN: Record<string, { colours: string[]; finishes: string[]; featured?: boolean; isNew?: boolean }> = {
  aurel:   { colours: ['Matte White', 'Matte Black', 'Champagne', 'Emerald Green', 'Burgundy'], finishes: ['Matte', 'Satin', 'Glossy'], featured: true, isNew: true },
  tessel:  { colours: ['Matte White', 'Matte Black', 'Champagne', 'Emerald Green', 'Burgundy'], finishes: ['Matte', 'Satin', 'Polished metallic'], featured: true },
  halo:    { colours: ['Matte White', 'Matte Black', 'Champagne'], finishes: ['Matte', 'Brushed metallic'], isNew: true },
  pleat:   { colours: ['Matte White', 'Emerald Green', 'Burgundy', 'Champagne', 'Matte Black'], finishes: ['Matte', 'Satin'], featured: true },
  obelisk: { colours: ['Matte Black', 'Champagne', 'Matte White'], finishes: ['Matte', 'Brushed metallic'] },
  cirro:   { colours: ['Matte White', 'Champagne'], finishes: ['Matte', 'Satin'], isNew: true },
};

function serve(glbs: Map<string, Uint8Array>) {
  const server = http.createServer(async (req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    try {
      if (url === '/') { res.setHeader('Content-Type', 'text/html'); res.end(await readFile(path.join(root, 'scripts/render/render.html'))); return; }
      if (url.startsWith('/models/')) { res.setHeader('Content-Type', 'model/gltf-binary'); res.end(glbs.get(url.slice(8).replace('.glb', ''))); return; }
      if (url.startsWith('/three/')) {
        const file = path.join(root, 'node_modules', url.slice(1));
        if (!file.startsWith(path.join(root, 'node_modules/three'))) throw new Error('forbidden');
        res.setHeader('Content-Type', 'text/javascript'); res.end(await readFile(file)); return;
      }
    } catch { /* fallthrough */ }
    res.statusCode = 404; res.end();
  });
  return new Promise<{ port: number; close: () => void }>((resolve) => server.listen(0, '127.0.0.1', () => resolve({ port: (server.address() as { port: number }).port, close: () => server.close() })));
}

async function main() {
  console.log('Removing previous demo content…');
  await removeDemoContent(db);

  const { data: colours } = await db.from('colours').select('*');
  const { data: finishes } = await db.from('finishes').select('*');
  const { data: cats } = await db.from('categories').select('*');
  const colourBy = (n: string) => colours!.find((c) => c.name === n)!;
  const finishBy = (n: string) => finishes!.find((f) => f.name === n)!;
  const catBy = (s?: string) => (s ? cats!.find((c) => c.slug === s) : undefined);

  // 1. Build STL files, convert locally for rendering
  const glbs = new Map<string, Uint8Array>();
  const stls = new Map<string, Buffer>();
  for (const l of DEMO_LAMPS) {
    const stl = toBinaryStl(l.build()); stls.set(l.key, stl);
    glbs.set(l.key, convertStlToGlb(stl.buffer.slice(stl.byteOffset, stl.byteOffset + stl.byteLength) as ArrayBuffer).glb);
  }
  const srv = await serve(glbs);
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('render page error:', e.message));
  await page.goto(`http://127.0.0.1:${srv.port}/`);
  await page.waitForFunction('window.ready === true');
  const render = async (opts: Record<string, unknown>) => {
    const dataUrl = await page.evaluate((o) => (window as unknown as { render: (o: unknown) => Promise<string> }).render(o), opts);
    return Buffer.from(dataUrl.split(',')[1], 'base64');
  };
  const lampOpt = (key: string, colour: string, finish: { roughness: number; metalness: number; clearcoat: number }, extra: Record<string, unknown> = {}) => {
    const l = DEMO_LAMPS.find((x) => x.key === key)!;
    return { url: `/models/${key}.glb`, colour, roughness: Number(finish.roughness), metalness: Number(finish.metalness), clearcoat: Number(finish.clearcoat), lightAt: l.lightAt, ...extra };
  };

  // 2. Products
  const created: Record<string, string> = {};
  let order = 0;
  for (const l of DEMO_LAMPS) {
    const plan = PLAN[l.key];
    const frame = FRAME[l.key];
    const slug = `demo-${l.key}`;
    const cat = catBy(l.category), sub = catBy(l.subcategory);
    console.log(`• ${l.name}`);
    const { data: product, error } = await db.from('products').insert({
      slug, code: l.code, name: l.name, short_description: l.short, long_description: l.long,
      category_id: cat?.id, subcategory_id: sub?.id, tags: ['demo'], is_featured: !!plan.featured, is_new_arrival: !!plan.isNew,
      is_demo: true, status: 'draft', availability: 'made_to_order', installation_type: l.installation, material_summary: l.material,
      dimension_unit: 'mm', model_settings: { environment: 'warm', autoRotate: true }, sort_order: order++,
    }).select().single();
    if (error) throw error;
    created[l.key] = product.id;

    // Original STL kept privately; converted through the same pipeline the dashboard uses.
    const stlPath = `products/${product.id}/${randomUUID()}-${l.key}.stl`;
    const up = await db.storage.from(PRIVATE_BUCKET).upload(stlPath, stls.get(l.key)!, { contentType: 'application/octet-stream' });
    if (up.error) throw up.error;
    const { data: orig } = await db.from('product_models').insert({ product_id: product.id, format: 'stl', role: 'original', bucket: PRIVATE_BUCKET, storage_path: stlPath, file_name: `${l.key}.stl`, size_bytes: stls.get(l.key)!.length }).select().single();
    const { stats } = await processStlModel(db, orig!.id);
    const [sx, sy, sz] = stats.bbox.size; // STL is Z-up: x,y footprint, z height
    const round = (n: number) => Math.round(n);
    await db.from('products').update({
      height: round(sz), ...(l.key === 'halo' ? { width: round(sx), depth: round(sy) } : Math.abs(sx - sy) < 2 ? { diameter: round(Math.max(sx, sy)) } : { width: round(sx), depth: round(sy) }),
    }).eq('id', product.id);

    await db.from('product_colours').insert(plan.colours.map((n, i) => ({ product_id: product.id, colour_id: colourBy(n).id, is_default: i === 0, sort_order: i })));
    await db.from('product_finishes').insert(plan.finishes.map((n, i) => ({ product_id: product.id, finish_id: finishBy(n).id, is_default: i === 0, sort_order: i })));
    await db.from('product_variants').insert(l.sizes.map((s, i) => ({
      product_id: product.id, variant_type: 'size', label: s.label, is_default: s.scale === 1, sort_order: i,
      height: round(sz * s.scale), ...(Math.abs(sx - sy) < 2 ? { diameter: round(sx * s.scale) } : { width: round(sx * s.scale) }),
    })));
    if (l.category === 'pendant-lighting') await db.from('product_variants').insert([
      { product_id: product.id, variant_type: 'cable_length', label: '1 m', is_default: true, sort_order: 0 },
      { product_id: product.id, variant_type: 'cable_length', label: '1.5 m', sort_order: 1 },
      { product_id: product.id, variant_type: 'cable_length', label: '2 m', sort_order: 2 },
    ]);
    await db.from('product_specifications').insert([
      { product_id: product.id, spec_group: 'technical', label: 'Lamp holder', value: 'E27 (demo value)', sort_order: 1 },
      { product_id: product.id, spec_group: 'technical', label: 'Recommended bulb', value: 'LED, 2700 K warm white (demo value)', sort_order: 2 },
      { product_id: product.id, spec_group: 'technical', label: 'Dimmable', value: 'With a dimmable bulb and dimmer (demo value)', sort_order: 3 },
      { product_id: product.id, spec_group: 'care', label: 'Cleaning', value: 'Dust with a soft dry cloth. Switch off and let cool first.', sort_order: 1 },
    ]);

    // 10 photographs: 5 colours (repeating if fewer) × 2 angles, each tagged with its colour.
    const shots: { colour: string; az: number; el: number }[] = [];
    for (let i = 0; i < 10; i++) shots.push({ colour: plan.colours[i % plan.colours.length], az: i < 5 ? 25 : -40, el: frame.elevation + (i < 5 ? 0 : 6) });
    const defaultFinish = finishBy(plan.finishes[0]);
    let n = 0;
    for (const s of shots) {
      const c = colourBy(s.colour);
      const png = await render({
        width: 1200, height: 1500, bg: 'light', bgColor: '#EAE5DB', target: frame.target, radius: frame.radius, margin: 1.3, azimuth: s.az, elevation: s.el, ...frame.scene,
        lamps: [lampOpt(l.key, c.hex, c.finish_id ? finishes!.find((f) => f.id === c.finish_id)! : defaultFinish, { lit: true, lightPower: 0.6 })],
      });
      const img = await optimiseImage(db, png, `demo/products/${l.key}`);
      await db.from('product_images').insert({
        product_id: product.id, storage_path: img.path, url: img.url, thumb_url: img.thumbUrl, width: img.width, height: img.height,
        alt: `${l.name} in ${c.name} — demonstration render`, caption: 'Demonstration render, not a photograph of a real product.',
        colour_id: c.id, sort_order: n, is_main: n === 0,
      });
      n++;
    }
    await db.from('products').update({ status: 'published' }).eq('id', product.id);
  }

  // Related products
  const rel = [['aurel', 'tessel'], ['aurel', 'cirro'], ['tessel', 'aurel'], ['pleat', 'obelisk'], ['obelisk', 'pleat'], ['halo', 'cirro'], ['cirro', 'halo']];
  await db.from('product_relations').insert(rel.map(([a, b], i) => ({ product_id: created[a], related_id: created[b], sort_order: i })));

  // 3. Editorial imagery (all demonstration renders)
  const W = '#F4F2EC', CH = '#C9AE83', EM = '#247653', BU = '#762C3B', BK = '#202020';
  const matte = finishBy('Matte'), satin = finishBy('Satin');
  const shot = async (folder: string, opts: Record<string, unknown>) => (await optimiseImage(db, await render(opts), `demo/${folder}`)).url;

  console.log('• hero and editorial images');
  const heroDesktop = await shot('home', { width: 2400, height: 1350, bg: 'dark', exposure: 1.1, target: [-0.3, 0.1, 0], radius: 0.36, azimuth: 0, elevation: -4, fov: 32,
    lamps: [lampOpt('aurel', CH, satin, { lit: true, glow: 0.9, lightPower: 2.4, position: [0, 0, 0] })] });
  const heroMobile = await shot('home', { width: 1080, height: 1700, bg: 'dark', exposure: 1.1, target: [0, -0.05, 0], radius: 0.5, azimuth: 0, elevation: -4, fov: 32,
    lamps: [lampOpt('aurel', CH, satin, { lit: true, glow: 0.9, lightPower: 2.4, position: [0, 0.12, 0] })] });
  const room = (lamps: Record<string, unknown>[], target: number[], radius: number, extra: Record<string, unknown> = {}) => ({
    width: 1800, height: 1350, bg: 'light', bgColor: '#E3DCCF', floor: 0, floorColor: '#CDBFA9', wall: -1.2, wallColor: '#ECE6DB', target, radius, azimuth: 18, elevation: 10, lamps, ...extra });
  const catImages: Record<string, string> = {
    'pendant-lighting': await shot('categories', { width: 1600, height: 1600, bg: 'dark', target: [0, 0.14, 0], radius: 0.36, elevation: -6, azimuth: 10, lamps: [lampOpt('tessel', W, matte, { lit: true, glow: 0.6, lightPower: 1.8 })] }),
    'wall-lighting': await shot('categories', { width: 1200, height: 1200, bg: 'dark', bgColor: '#262724', wall: 0, wallColor: '#3a3833', target: [0, 0, 0.04], radius: 0.24, elevation: 4, azimuth: 30, lamps: [lampOpt('halo', CH, finishBy('Brushed metallic'), { lit: true, lightPower: 1.2 })] }),
    'ceiling-lighting': await shot('categories', { width: 1200, height: 1200, bg: 'dark', ceiling: 0.001, ceilingColor: '#3a3833', target: [0, -0.04, 0], radius: 0.3, elevation: -28, azimuth: 0, lamps: [lampOpt('cirro', W, matte, { lit: true, lightPower: 1.2 })] }),
    'table-lighting': await shot('categories', { width: 1200, height: 1200, bg: 'dark', floor: 0, floorColor: '#2c2b28', target: [0, 0.23, 0], radius: 0.3, elevation: 8, azimuth: 20, lamps: [lampOpt('pleat', EM, satin, { lit: true, glow: 0.5, lightPower: 1.4 })] }),
    'floor-lighting': await shot('categories', { width: 1200, height: 1200, bg: 'dark', floor: 0, floorColor: '#2c2b28', target: [0, 0.8, 0], radius: 0.9, elevation: 6, azimuth: 20, lamps: [lampOpt('obelisk', BK, matte, { lit: true, glow: 0.5, lightPower: 2.2 })] }),
  };
  for (const [slug, url] of Object.entries(catImages)) await db.from('categories').update({ image_url: url }).eq('slug', slug);

  const living = await shot('inspiration', room([lampOpt('obelisk', BK, matte, { lit: true, lightPower: 2, position: [-1.05, 0, -0.6] }), lampOpt('pleat', CH, satin, { lit: true, lightPower: 1, position: [0.55, 0.45, -0.3] })],
    [-0.2, 0.62, -0.4], 1.2, { boxes: [{ size: [1.6, 0.42, 0.8], position: [-0.05, 0.21, -0.5], color: '#9C8C77' }, { size: [0.5, 0.45, 0.45], position: [0.55, 0.225, -0.3], color: '#5c5348' }] }));
  const dining = await shot('inspiration', room([lampOpt('aurel', EM, satin, { lit: true, glow: 0.12, lightPower: 1, position: [-0.32, 1.25, -0.4] }), lampOpt('aurel', EM, satin, { lit: true, glow: 0.12, lightPower: 1, position: [0.32, 1.25, -0.4] })],
    [0, 1.0, -0.4], 0.85, { elevation: 4, boxes: [{ size: [1.5, 0.05, 0.85], position: [0, 0.74, -0.4], color: '#6b5640' }, { size: [0.08, 0.72, 0.08], position: [-0.65, 0.36, -0.7], color: '#6b5640' }, { size: [0.08, 0.72, 0.08], position: [0.65, 0.36, -0.1], color: '#6b5640' }] }));
  const bedroom = await shot('inspiration', room([lampOpt('halo', CH, finishBy('Brushed metallic'), { lit: true, lightPower: 1, position: [-0.55, 0.95, -1.2] }), lampOpt('halo', CH, finishBy('Brushed metallic'), { lit: true, lightPower: 1, position: [0.55, 0.95, -1.2] })],
    [0, 0.7, -0.8], 0.9, { boxes: [{ size: [1.6, 0.35, 1.9], position: [0, 0.175, -0.25], color: '#D9CFBF' }, { size: [1.7, 0.9, 0.08], position: [0, 0.45, -1.16], color: '#8b7a65' }] }));
  const minimal = await shot('inspiration', room([lampOpt('tessel', BK, matte, { lit: true, lightPower: 1.2, position: [0, 1.15, -0.5] })], [0, 0.9, -0.5], 0.8, { wallColor: '#D9D2C5', floorColor: '#B9B0A2', boxes: [{ size: [1.2, 0.04, 0.6], position: [0, 0.72, -0.5], color: '#F4F2EC' }] }));
  const sculptural = await shot('inspiration', room([lampOpt('tessel', BU, finishBy('Polished metallic'), { lit: true, glow: 0.5, lightPower: 1.6, position: [0, 0.85, -0.4] })], [0, 0.95, -0.4], 0.55, { bg: 'dark', bgColor: '#24221f', wallColor: '#36332e', floorColor: '#2a2723' }));
  const philosophy = await shot('home', { width: 1200, height: 1500, bg: 'light', target: [0, 0.23, 0], radius: 0.3, elevation: 4, azimuth: -30, floor: 0, lamps: [lampOpt('pleat', W, matte, { lit: true, lightPower: 0.8 })] });

  const insp = [
    { slug: 'demo-modern-living', title: 'Modern Living', description: 'Demonstration collection — layered floor and table light for a calm living room.', cover_url: living, product_ids: [created.obelisk, created.pleat, created.halo] },
    { slug: 'demo-luxury-dining', title: 'Luxury Dining', description: 'Demonstration collection — a pair of pendants over the table.', cover_url: dining, product_ids: [created.aurel, created.tessel, created.cirro] },
    { slug: 'demo-contemporary-bedroom', title: 'Contemporary Bedroom', description: 'Demonstration collection — soft wall light either side of the bed.', cover_url: bedroom, product_ids: [created.halo, created.pleat] },
    { slug: 'demo-minimal-architecture', title: 'Minimal Architecture', description: 'Demonstration collection — clean geometry, white light.', cover_url: minimal, product_ids: [created.tessel, created.cirro] },
    { slug: 'demo-sculptural-spaces', title: 'Sculptural Spaces', description: 'Demonstration collection — pieces that read as objects.', cover_url: sculptural, product_ids: [created.tessel, created.aurel, created.obelisk] },
  ];
  await db.from('inspiration_collections').insert(insp.map((x, i) => ({ ...x, is_demo: true, sort_order: i })));

  const article = (title: string, slug: string, excerpt: string, cover: string, body: string, related: string[], daysAgo: number) => ({
    slug, title, excerpt, cover_url: cover, body, author: 'LUMARQ (demo)', status: 'published', is_demo: true, related_product_ids: related,
    published_at: new Date(Date.now() - daysAgo * 86400_000).toISOString(), reading_minutes: Math.max(1, Math.round(body.split(/\s+/).length / 220)),
  });
  const note = '*Demonstration article. Replace or delete it in Dashboard → Journal.*\n\n';
  await db.from('journal_articles').insert([
    article('How high to hang a pendant over a dining table', 'demo-pendant-height-dining', 'A practical guide to height, spacing and size so a pendant lights the table without glare.', dining,
      note + '## Start with the table\n\nA pendant over a dining table should light the surface, not the eyes of the people sitting there. A common starting point is to leave roughly 75–90 cm between the tabletop and the bottom of the shade, then adjust for your ceiling height and the shape of the shade.\n\n## Size and spacing\n\nAs a rule of thumb, a single shade looks balanced at about one-third to one-half of the table width. For longer tables, two or three smaller pendants spaced evenly along the length usually read better than one large piece.\n\n## Colour temperature\n\nWarm white light (around 2700 K) flatters food and skin and keeps the room relaxed. A dimmer lets the same pendant work for a weekday dinner and a long evening.',
      [created.aurel, created.tessel], 3),
    article('Layering light in a living room', 'demo-layering-living-room-light', 'Ambient, task and accent light — and how three lamps can do the work of one harsh ceiling fitting.', living,
      note + '## Three layers\n\n**Ambient** light fills the room. **Task** light helps you read or work. **Accent** light draws the eye to a wall, a shelf or an object.\n\n## Work at different heights\n\nMixing heights — a floor lamp beside the sofa, a table lamp on a side table, a wall light near the shelves — creates depth and avoids flat, shadowless rooms.\n\n## Switch in groups\n\nPutting each layer on its own switch or dimmer lets the room change from bright and practical to quiet and warm.',
      [created.obelisk, created.pleat, created.halo], 9),
    article('Why sculptural lamps work in minimal rooms', 'demo-sculptural-lamps-minimal-rooms', 'In a pared-back space a single lamp can carry the room — on and off.', sculptural,
      note + '## The lamp as an object\n\nIn a minimal room, every object is noticed. A lamp with a strong silhouette becomes a piece of sculpture during the day and a source of atmosphere at night.\n\n## Let it breathe\n\nGive a sculptural piece space: an uncluttered wall, a clear corner, a table without competing objects.\n\n## Consider the shadow\n\nFaceted and pleated shades throw patterns onto walls and ceilings. Position them where that pattern adds to the room.',
      [created.tessel, created.pleat], 16),
  ]);

  // Homepage imagery
  const { data: sections } = await db.from('homepage_sections').select('*');
  const upd = async (type: string, patch: Record<string, unknown>) => {
    const s = sections!.find((x) => x.section_type === type); if (!s) return;
    await db.from('homepage_sections').update({ content: { ...s.content, ...patch } }).eq('id', s.id);
  };
  await upd('hero', { image_url: heroDesktop, mobile_image_url: heroMobile });
  await upd('design_philosophy', { image_url: philosophy });
  await upd('brand_story', { image_url: minimal });

  await browser.close(); srv.close();
  console.log('Demo content ready.');
}

main().catch((e) => { console.error(e); process.exit(1); });
