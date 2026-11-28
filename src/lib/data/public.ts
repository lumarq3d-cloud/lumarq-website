import 'server-only';
import { cache } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { publicClient } from '@/lib/supabase/public';
import type {
  Article, Category, Colour, Finish, HomepageSection, Inspiration, NavItem, Product, ProductCard,
  ProductFull, SiteSettings, WebsitePage, WhatsAppContact,
} from '@/lib/types';

const DEFAULT_SETTINGS: SiteSettings = {
  brand: { name: 'LUMARQ', tagline: 'Light, shaped into art.', logo_url: null, copyright: 'LUMARQ' },
  theme: {
    ivory: '#F4F0E8', linen: '#EAE5DB', ink: '#20211F', graphite: '#65615A',
    champagne: '#C9AE83', amber: '#E6B878', charcoal: '#20211F', stone: '#B9B3A8',
  },
  seo: {
    default_title: 'LUMARQ — Light, shaped into art.', title_template: '%s · LUMARQ',
    description: 'Contemporary designer lighting.', og_image_url: null, google_analytics_id: '', search_console_verification: '',
  },
  social: {},
  footer: { blurb: '' },
  catalogue: { products_per_page: 24, show_wishlist: true, show_compare: true },
  contact: { heading: 'Talk to us on WhatsApp', text: '', show_enquiry_form: true },
};

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`Could not load ${what}: ${res.error.message}`);
  return res.data as T;
}

export const getSettings = cache(async (db: SupabaseClient = publicClient()): Promise<SiteSettings> => {
  const rows = check(await db.from('site_settings').select('key,value'), 'settings') as { key: string; value: Record<string, unknown> }[];
  const out = structuredClone(DEFAULT_SETTINGS) as unknown as Record<string, Record<string, unknown>>;
  for (const r of rows) out[r.key] = { ...(out[r.key] || {}), ...r.value };
  return out as unknown as SiteSettings;
});

export const getNav = cache(async (): Promise<NavItem[]> =>
  check(await publicClient().from('navigation_items').select('*').order('sort_order'), 'navigation'));

export const getWhatsAppContacts = cache(async (): Promise<WhatsAppContact[]> =>
  check(await publicClient().from('whatsapp_contacts').select('*').order('sort_order'), 'WhatsApp contacts'));

export const getCategories = cache(async (): Promise<(Category & { productCount: number })[]> => {
  const db = publicClient();
  const cats = check(await db.from('categories').select('*').order('sort_order'), 'categories') as Category[];
  const prods = check(await db.from('products').select('category_id,subcategory_id'), 'product counts') as { category_id: string | null; subcategory_id: string | null }[];
  return cats.map((c) => ({
    ...c,
    productCount: prods.filter((p) => p.category_id === c.id || p.subcategory_id === c.id).length,
  }));
});

export async function getCategoryBySlug(slug: string) {
  const cats = await getCategories();
  const category = cats.find((c) => c.slug === slug) || null;
  if (!category) return null;
  const parent = category.parent_id ? cats.find((c) => c.id === category.parent_id) || null : null;
  const children = cats.filter((c) => c.parent_id === category.id);
  return { category, parent, children };
}

const CARD_SELECT = `id,slug,name,code,is_featured,is_new_arrival,is_demo,availability,published_at,category_id,subcategory_id,
  material_summary,installation_type,height,width,depth,diameter,dimension_unit,short_description,sort_order,tags,
  category:categories!products_category_id_fkey(name,slug),
  product_images(url,thumb_url,alt,width,height,sort_order,is_main,media_type,colour_id),
  product_colours(is_default,sort_order,colours(id,name,hex)),
  product_finishes(finishes(id,name)),
  product_variants(variant_type,label)`;

type RawCard = Product & {
  category: { name: string; slug: string } | null;
  product_images: { url: string; thumb_url: string | null; alt: string | null; width: number | null; height: number | null; sort_order: number; is_main: boolean; media_type: string; colour_id: string | null }[];
  product_colours: { is_default: boolean; sort_order: number; colours: { id: string; name: string; hex: string } | null }[];
  product_finishes: { finishes: { id: string; name: string } | null }[];
  product_variants: { variant_type: string; label: string }[];
};

export type CatalogueItem = ProductCard & {
  subcategory_id: string | null; material: string | null; installation: string | null;
  height: number | null; width: number | null; depth: number | null; diameter: number | null; unit: string;
  colourIds: string[]; finishIds: string[]; finishNames: string[]; sizes: string[]; text: string; sort_order: number;
};

function toCard(p: RawCard): CatalogueItem {
  const imgs = [...(p.product_images || [])].filter((i) => i.media_type === 'image')
    .sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.sort_order - b.sort_order);
  const colours = [...(p.product_colours || [])].sort((a, b) => a.sort_order - b.sort_order)
    .map((pc) => pc.colours).filter(Boolean) as { id: string; name: string; hex: string }[];
  const finishes = (p.product_finishes || []).map((f) => f.finishes).filter(Boolean) as { id: string; name: string }[];
  return {
    id: p.id, slug: p.slug, name: p.name, code: p.code, is_featured: p.is_featured, is_new_arrival: p.is_new_arrival,
    is_demo: p.is_demo, availability: p.availability, published_at: p.published_at, category_id: p.category_id,
    subcategory_id: p.subcategory_id, categoryName: p.category?.name ?? null,
    image: imgs[0] ? { url: imgs[0].url, alt: imgs[0].alt, width: imgs[0].width, height: imgs[0].height } : null,
    hoverImage: imgs[1] ? { url: imgs[1].url, alt: imgs[1].alt } : null,
    colours: colours.map(({ name, hex }) => ({ name, hex })),
    colourIds: colours.map((c) => c.id), finishIds: finishes.map((f) => f.id), finishNames: finishes.map((f) => f.name),
    material: p.material_summary, installation: p.installation_type,
    height: p.height, width: p.width, depth: p.depth, diameter: p.diameter, unit: p.dimension_unit,
    sizes: (p.product_variants || []).filter((v) => v.variant_type === 'size').map((v) => v.label),
    text: [p.name, p.code, p.short_description, p.material_summary, p.category?.name, ...(p.tags || [])].filter(Boolean).join(' ').toLowerCase(),
    sort_order: p.sort_order,
  };
}

// The whole published catalogue in one cached query. A lighting catalogue is small (hundreds of
// products), so filtering and facet counts happen in memory; this keeps every combination of
// filters fast and consistent. Move filtering into SQL if the catalogue grows past ~2,000 products.
export const getCatalogue = cache(async (): Promise<CatalogueItem[]> => {
  const rows = check(
    await publicClient().from('products').select(CARD_SELECT).order('sort_order').order('published_at', { ascending: false }),
    'products',
  ) as unknown as RawCard[];
  return rows.map(toCard);
});

export async function getProductCardsByIds(ids: string[]) {
  if (!ids.length) return [];
  const all = await getCatalogue();
  const byId = new Map(all.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter(Boolean) as CatalogueItem[];
}

export const getColoursAndFinishes = cache(async () => {
  const db = publicClient();
  const colours = check(await db.from('colours').select('*').order('sort_order'), 'colours') as Colour[];
  const finishes = check(await db.from('finishes').select('*').order('sort_order'), 'finishes') as Finish[];
  return { colours, finishes };
});

const FULL_SELECT = `*,
  product_images(*), product_models(*), product_variants(*), product_specifications(*), product_files(*),
  product_colours(is_default,sort_order,colours(*)), product_finishes(is_default,sort_order,finishes(*))`;

type RawFull = Product & {
  product_images: ProductFull['images']; product_models: NonNullable<ProductFull['model']>[];
  product_variants: ProductFull['variants']; product_specifications: ProductFull['specs']; product_files: ProductFull['files'];
  product_colours: { is_default: boolean; sort_order: number; colours: Colour | null }[];
  product_finishes: { is_default: boolean; sort_order: number; finishes: Finish | null }[];
};

export function shapeProduct(p: RawFull, cats: Category[]): ProductFull {
  const bySort = <T extends { sort_order: number }>(a: T, b: T) => a.sort_order - b.sort_order;
  const display = (p.product_models || []).filter((m) => m.role === 'display' && m.status === 'ready' && m.is_active)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return {
    ...p,
    images: [...(p.product_images || [])].sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.sort_order - b.sort_order),
    model: display[0] || null,
    colours: [...(p.product_colours || [])].sort(bySort).filter((c) => c.colours && c.colours.is_enabled)
      .map((c) => ({ ...(c.colours as Colour), is_default: c.is_default })),
    finishes: [...(p.product_finishes || [])].sort(bySort).filter((f) => f.finishes && f.finishes.is_enabled)
      .map((f) => ({ ...(f.finishes as Finish), is_default: f.is_default })),
    variants: [...(p.product_variants || [])].sort(bySort),
    specs: [...(p.product_specifications || [])].sort(bySort),
    files: [...(p.product_files || [])].filter((f) => f.is_public && f.url).sort(bySort),
    category: cats.find((c) => c.id === p.category_id) || null,
    subcategory: cats.find((c) => c.id === p.subcategory_id) || null,
  };
}

export async function getProductBySlug(slug: string, db: SupabaseClient = publicClient()): Promise<ProductFull | null> {
  const res = await db.from('products').select(FULL_SELECT).eq('slug', slug).maybeSingle();
  const raw = check(res, 'product') as RawFull | null;
  if (!raw) return null;
  const cats = check(await db.from('categories').select('*'), 'categories') as Category[];
  return shapeProduct(raw, cats);
}

export async function getRelatedProducts(product: ProductFull, limit = 4) {
  const db = publicClient();
  const rel = check(await db.from('product_relations').select('related_id,sort_order').eq('product_id', product.id).order('sort_order'), 'related') as { related_id: string }[];
  const all = await getCatalogue();
  const chosen = rel.map((r) => all.find((p) => p.id === r.related_id)).filter(Boolean) as CatalogueItem[];
  // Fill with products sharing the subcategory, then category, then finish.
  const score = (p: CatalogueItem) =>
    (p.subcategory_id && p.subcategory_id === product.subcategory_id ? 4 : 0) +
    (p.category_id === product.category_id ? 2 : 0) +
    (p.finishIds.some((f) => product.finishes.some((pf) => pf.id === f)) ? 1 : 0);
  const rest = all.filter((p) => p.id !== product.id && !chosen.some((c) => c.id === p.id))
    .map((p) => ({ p, s: score(p) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.p);
  return [...chosen, ...rest].slice(0, limit);
}

export const getHomepageSections = cache(async (): Promise<HomepageSection[]> =>
  check(await publicClient().from('homepage_sections').select('id,section_type,title,sort_order,is_enabled,content').order('sort_order'), 'homepage'));

export const getArticles = cache(async (limit = 50): Promise<Article[]> =>
  check(await publicClient().from('journal_articles').select('*').order('published_at', { ascending: false }).limit(limit), 'journal'));

export async function getArticle(slug: string): Promise<Article | null> {
  return check(await publicClient().from('journal_articles').select('*').eq('slug', slug).maybeSingle(), 'article');
}

export const getInspirations = cache(async (): Promise<Inspiration[]> =>
  check(await publicClient().from('inspiration_collections').select('*').order('sort_order'), 'inspiration'));

export async function getInspiration(slug: string): Promise<Inspiration | null> {
  return check(await publicClient().from('inspiration_collections').select('*').eq('slug', slug).maybeSingle(), 'inspiration');
}

export async function getPage(slug: string): Promise<WebsitePage | null> {
  return check(await publicClient().from('website_pages').select('*').eq('slug', slug).maybeSingle(), 'page');
}

export async function getPublishedPageSlugs(): Promise<string[]> {
  const rows = check(await publicClient().from('website_pages').select('slug'), 'pages') as { slug: string }[];
  return rows.map((r) => r.slug);
}
