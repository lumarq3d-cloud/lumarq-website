import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import sharp from 'sharp';
import { getProductBySlug, getSettings } from '@/lib/data/public';
import { formatDimension } from '@/lib/format';
import { publicEnv } from '@/lib/env';

export const revalidate = 300;

const INK = rgb(0.125, 0.129, 0.122), GREY = rgb(0.4, 0.38, 0.35), RULE = rgb(0.8, 0.78, 0.74), CHAMPAGNE = rgb(0.79, 0.68, 0.51);

async function jpeg(url: string) {
  const res = await fetch(url);
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  return sharp(buf).resize(1400, 1400, { fit: 'inside' }).flatten({ background: '#F4F0E8' }).jpeg({ quality: 82 }).toBuffer();
}

// Standard PDF fonts only cover Latin text; replace anything they cannot draw.
function safe(font: PDFFont, s: string) {
  return [...s].map((ch) => { try { font.encodeText(ch); return ch; } catch { return '?'; } }).join('');
}

function wrap(font: PDFFont, text: string, size: number, width: number) {
  const words = safe(font, text).split(/\s+/); const lines: string[] = []; let line = '';
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (font.widthOfTextAtSize(t, size) > width && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  return lines;
}

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return new Response('Not found', { status: 404 });
  const settings = await getSettings();
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${p.name} — specification`); pdf.setAuthor(settings.brand.name); pdf.setCreator(settings.brand.name);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 48;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;
  const text = (s: string, x: number, yy: number, size: number, font = sans, color = INK) => page.drawText(safe(font, s), { x, y: yy, size, font, color });
  const ensure = (need: number) => { if (y - need < M + 30) { page = pdf.addPage([W, H]); y = H - M; } };

  text(settings.brand.name.toUpperCase().split('').join(' '), M, y, 11, bold);
  text('SPECIFICATION SHEET', W - M - bold.widthOfTextAtSize('SPECIFICATION SHEET', 8), y, 8, bold, GREY);
  y -= 14; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: CHAMPAGNE });

  // Photographs: main + up to three more
  const imgs = p.images.filter((i) => i.media_type === 'image').slice(0, 4);
  const embedded = (await Promise.all(imgs.map(async (i) => { try { const b = await jpeg(i.url); return b ? pdf.embedJpg(b) : null; } catch { return null; } }))).filter(Boolean) as Awaited<ReturnType<typeof pdf.embedJpg>>[];
  y -= 24;
  if (embedded[0]) {
    const box = 300; const d = embedded[0].scaleToFit(box, box);
    page.drawImage(embedded[0], { x: M, y: y - d.height, width: d.width, height: d.height });
    const thumbs = embedded.slice(1); const tw = (W - M * 2 - box - 16);
    thumbs.forEach((im, k) => { const t = im.scaleToFit(tw, 92); page.drawImage(im, { x: M + box + 16, y: y - (k + 1) * 100 + (92 - t.height), width: t.width, height: t.height }); });
    y -= Math.max(d.height, thumbs.length * 100) + 24;
  }

  text(p.name, M, y - 26, 28, serif); y -= 40;
  const meta = [p.category?.name, p.subcategory?.name, p.code && `Ref. ${p.code}`].filter(Boolean).join('  ·  ');
  if (meta) { text(meta, M, y - 6, 9, sans, GREY); y -= 18; }
  if (p.is_demo) { text('Demonstration product — not real inventory', M, y - 6, 9, bold, CHAMPAGNE); y -= 16; }
  if (p.short_description) { for (const l of wrap(sans, p.short_description, 10.5, W - M * 2)) { y -= 15; text(l, M, y, 10.5); } }
  y -= 18;

  const section = (title: string, rows: [string, string][]) => {
    if (!rows.length) return;
    ensure(30 + rows.length * 17);
    text(title.toUpperCase(), M, y, 8, bold, GREY); y -= 8;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: RULE });
    for (const [k, v] of rows) {
      const lines = wrap(sans, v, 9.5, W - M * 2 - 170);
      ensure(lines.length * 13 + 6);
      y -= 15; text(k, M, y, 9.5, sans, GREY);
      lines.forEach((l, i) => text(l, M + 170, y - i * 13, 9.5));
      y -= (lines.length - 1) * 13 + 3;
    }
    y -= 18;
  };
  const u = p.dimension_unit;
  section('Dimensions', ([
    ['Height', formatDimension(p.height, u)], ['Width', formatDimension(p.width, u)], ['Depth', formatDimension(p.depth, u)],
    ['Diameter', formatDimension(p.diameter, u)], ['Cable length', formatDimension(p.cable_length, u)], ['Weight', p.weight_kg ? `${Number(p.weight_kg)} kg` : null],
    ...p.custom_dimensions.map((d) => [d.label, d.value]),
    ...p.variants.filter((v) => v.variant_type === 'size').map((v) => [`Size: ${v.label}`, [v.height && `H ${formatDimension(v.height, u)}`, v.width && `W ${formatDimension(v.width, u)}`, v.diameter && `Diameter ${formatDimension(v.diameter, u)}`].filter(Boolean).join(', ') || v.label]),
  ] as [string, string | null][]).filter(([, v]) => v) as [string, string][]);
  const g = (name: string) => p.specs.filter((s) => s.spec_group === name).map((s) => [s.label, s.value] as [string, string]);
  section('Materials', [...(p.material_summary ? [['Material', p.material_summary] as [string, string]] : []), ...g('materials')]);
  section('Finishes & colours', [
    ...(p.finishes.length ? [['Finishes', p.finishes.map((f) => f.name).join(', ')] as [string, string]] : []),
    ...(p.colours.length ? [['Colours', p.colours.map((c) => `${c.name} (${c.hex})`).join(', ')] as [string, string]] : []), ...g('finish')]);
  section('Technical', g('technical'));
  section('Installation', [...(p.installation_type ? [['Type', p.installation_type] as [string, string]] : []), ...g('installation')]);
  section('Care', g('care'));

  const url = `${publicEnv.siteUrl}/products/${p.slug}`;
  for (const pg of pdf.getPages()) {
    pg.drawLine({ start: { x: M, y: M }, end: { x: W - M, y: M }, thickness: 0.5, color: RULE });
    pg.drawText(safe(sans, `${settings.brand.name} — ${settings.brand.tagline}`), { x: M, y: M - 14, size: 8, font: sans, color: GREY });
    pg.drawText(safe(sans, url), { x: W - M - sans.widthOfTextAtSize(url, 8), y: M - 14, size: 8, font: sans, color: GREY });
  }
  const bytes = await pdf.save();
  return new Response(Buffer.from(bytes), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${p.slug}-specification.pdf"`, 'Cache-Control': 'public, s-maxage=300' },
  });
}
