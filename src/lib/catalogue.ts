import type { CatalogueItem } from '@/lib/data/public';
import { AVAILABILITY_LABEL } from '@/lib/format';

export type Params = Record<string, string | string[] | undefined>;
export const DIM_KEYS = ['height', 'width', 'depth', 'diameter'] as const;
export type DimKey = (typeof DIM_KEYS)[number];
export const DIM_BUCKETS: { id: string; label: string; min: number; max: number }[] = [
  { id: 'xs', label: 'Under 250 mm', min: 0, max: 250 },
  { id: 's', label: '250–450 mm', min: 250, max: 450 },
  { id: 'm', label: '450–800 mm', min: 450, max: 800 },
  { id: 'l', label: '800–1,200 mm', min: 800, max: 1200 },
  { id: 'xl', label: 'Over 1,200 mm', min: 1200, max: Infinity },
];
const TO_MM: Record<string, number> = { mm: 1, cm: 10, in: 25.4 };

export const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? v.split(',') : []).filter(Boolean);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';

export function parseFilters(sp: Params) {
  return {
    sub: many(sp.sub), colour: many(sp.colour), finish: many(sp.finish), material: many(sp.material),
    size: many(sp.size), install: many(sp.install), avail: many(sp.avail),
    height: many(sp.height), width: many(sp.width), depth: many(sp.depth), diameter: many(sp.diameter),
    q: one(sp.q).trim().slice(0, 80), sort: one(sp.sort) || 'featured', page: Math.max(1, parseInt(one(sp.page)) || 1),
  };
}
export type Filters = ReturnType<typeof parseFilters>;

function inBucket(value: number | null, unit: string, bucketIds: string[]) {
  if (!bucketIds.length) return true;
  if (value == null) return false;
  const mm = Number(value) * (TO_MM[unit] ?? 1);
  return bucketIds.some((id) => { const b = DIM_BUCKETS.find((x) => x.id === id); return b ? mm >= b.min && mm < b.max : false; });
}

type Facet = 'sub' | 'colour' | 'finish' | 'material' | 'size' | 'install' | 'avail' | DimKey;

function matches(p: CatalogueItem, f: Filters, skip?: Facet) {
  const any = (sel: string[], vals: (string | null)[]) => !sel.length || sel.some((s) => vals.includes(s));
  if (skip !== 'sub' && !any(f.sub, [p.subcategory_id])) return false;
  if (skip !== 'colour' && !any(f.colour, p.colourIds)) return false;
  if (skip !== 'finish' && !any(f.finish, p.finishIds)) return false;
  if (skip !== 'material' && !any(f.material, [p.material])) return false;
  if (skip !== 'size' && !any(f.size, p.sizes)) return false;
  if (skip !== 'install' && !any(f.install, [p.installation])) return false;
  if (skip !== 'avail' && !any(f.avail, [p.availability])) return false;
  for (const k of DIM_KEYS) if (skip !== k && !inBucket(p[k], p.unit, f[k])) return false;
  if (f.q) { const words = f.q.toLowerCase().split(/\s+/); if (!words.every((w) => p.text.includes(w))) return false; }
  return true;
}

export function applyFilters(items: CatalogueItem[], f: Filters) {
  const out = items.filter((p) => matches(p, f));
  if (f.sort === 'newest') out.sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''));
  else if (f.sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name));
  else out.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order);
  return out;
}

export type FacetGroup = { key: Facet; label: string; options: { value: string; label: string; count: number; swatch?: string }[] };

// Options are computed from the products in scope; each count reflects the other active filters.
export function buildFacets(items: CatalogueItem[], f: Filters, lookups: {
  subcategories: { id: string; name: string }[]; colours: { id: string; name: string; hex: string }[]; finishes: { id: string; name: string }[];
}): FacetGroup[] {
  const count = (key: Facet, test: (p: CatalogueItem) => boolean) => items.filter((p) => matches(p, f, key) && test(p)).length;
  const groups: FacetGroup[] = [];
  const push = (key: Facet, label: string, options: FacetGroup['options']) => {
    const opts = options.filter((o) => o.count > 0 || many(f[key as keyof Filters] as string[]).includes(o.value));
    if (opts.length) groups.push({ key, label, options: opts });
  };
  push('sub', 'Type', lookups.subcategories.map((s) => ({ value: s.id, label: s.name, count: count('sub', (p) => p.subcategory_id === s.id) })));
  push('colour', 'Colour', lookups.colours.map((c) => ({ value: c.id, label: c.name, swatch: c.hex, count: count('colour', (p) => p.colourIds.includes(c.id)) })));
  push('finish', 'Finish', lookups.finishes.map((x) => ({ value: x.id, label: x.name, count: count('finish', (p) => p.finishIds.includes(x.id)) })));
  const uniq = (vals: (string | null)[]) => [...new Set(vals.filter(Boolean) as string[])].sort();
  push('material', 'Material', uniq(items.map((p) => p.material)).map((m) => ({ value: m, label: m, count: count('material', (p) => p.material === m) })));
  push('size', 'Size', uniq(items.flatMap((p) => p.sizes)).map((s) => ({ value: s, label: s, count: count('size', (p) => p.sizes.includes(s)) })));
  for (const k of DIM_KEYS) {
    push(k, k[0].toUpperCase() + k.slice(1), DIM_BUCKETS.map((b) => ({ value: b.id, label: b.label, count: count(k, (p) => inBucket(p[k], p.unit, [b.id])) })));
  }
  push('install', 'Installation', uniq(items.map((p) => p.installation)).map((m) => ({ value: m, label: m, count: count('install', (p) => p.installation === m) })));
  push('avail', 'Availability', Object.entries(AVAILABILITY_LABEL).map(([v, l]) => ({ value: v, label: l, count: count('avail', (p) => p.availability === v) })));
  return groups;
}
