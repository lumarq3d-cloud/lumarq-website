// One definition per manageable table drives both the dashboard forms (client) and the
// server-side validation (zod), so the two can never drift apart.
import { z } from 'zod';

export type Field = {
  name: string; label: string; help?: string; required?: boolean; max?: number; min?: number; step?: number;
  type: 'text' | 'slug' | 'textarea' | 'markdown' | 'number' | 'checkbox' | 'select' | 'colour' | 'image' | 'url' | 'multiselect' | 'datetime' | 'readonly';
  options?: { value: string; label: string }[]; optionsFrom?: string; slugFrom?: string; placeholder?: string; wide?: boolean;
};

export type Resource = {
  key: string; table: string; title: string; singular: string; intro: string;
  columns: { name: string; label: string; kind?: 'text' | 'bool' | 'swatch' | 'image' | 'date' | 'status' }[];
  fields: Field[]; orderable?: boolean; orderBy?: { column: string; ascending: boolean }; canCreate?: boolean; canDelete?: boolean;
  deleteWarning?: string; searchable?: string[];
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HEX = /^#[0-9A-Fa-f]{6}$/;
const URLISH = /^(https:\/\/|http:\/\/127\.0\.0\.1|http:\/\/localhost|\/)/;

export function zodFor(fields: Field[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const f of fields) {
    if (f.type === 'readonly') continue;
    let s: z.ZodType;
    const emptyToNull = (inner: z.ZodType) => z.preprocess((v) => (v === '' || v === undefined ? null : v), f.required ? inner : inner.nullable());
    switch (f.type) {
      case 'text': case 'textarea': case 'markdown':
        s = emptyToNull(z.string().trim().max(f.max ?? (f.type === 'text' ? 200 : 50000)).min(f.required ? 1 : 0)); break;
      case 'slug': s = z.string().trim().toLowerCase().regex(SLUG, `${f.label} may only contain lowercase letters, numbers and hyphens`).max(80); break;
      case 'number': s = emptyToNull(z.coerce.number().min(f.min ?? -1e9).max(f.max ?? 1e9)); break;
      case 'checkbox': s = z.preprocess((v) => v === true || v === 'on' || v === 'true', z.boolean()); break;
      case 'select': s = f.options ? emptyToNull(z.enum(f.options.map((o) => o.value) as [string, ...string[]])) : emptyToNull(z.uuid()); break;
      case 'colour': s = z.string().trim().regex(HEX, `${f.label} must be a HEX colour such as #C9AE83`); break;
      case 'image': case 'url': s = emptyToNull(z.string().trim().max(1000).regex(URLISH, `${f.label} must be a link starting with https:// or /`)); break;
      case 'multiselect': s = z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.uuid()).max(200)); break;
      case 'datetime': s = emptyToNull(z.iso.datetime({ offset: true }).or(z.iso.datetime({ local: true }))); break;
      default: s = z.unknown();
    }
    shape[f.name] = f.required && f.type !== 'checkbox' && f.type !== 'multiselect' ? s : s.optional();
  }
  return z.object(shape);
}

const yes = { kind: 'bool' as const };

export const RESOURCES: Record<string, Resource> = {
  categories: {
    key: 'categories', table: 'categories', title: 'Categories', singular: 'category', orderable: true,
    intro: 'Categories and subcategories organise the catalogue. A subcategory is a category with a parent.',
    columns: [{ name: 'image_url', label: '', kind: 'image' }, { name: 'display_name', label: 'Name' }, { name: 'parent_name', label: 'Parent' }, { name: 'is_enabled', label: 'Visible', ...yes }, { name: 'is_featured', label: 'Featured', ...yes }],
    searchable: ['name', 'slug'], deleteWarning: 'Products in this category will become uncategorised. Subcategories must be moved or deleted first.',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, max: 120 },
      { name: 'slug', label: 'Web address (slug)', type: 'slug', slugFrom: 'name', help: 'Used in the link, e.g. /collections/pendant-lighting' },
      { name: 'parent_id', label: 'Parent category', type: 'select', optionsFrom: 'topCategories', help: 'Leave empty for a main category.' },
      { name: 'description', label: 'Short description', type: 'textarea', max: 500 },
      { name: 'image_url', label: 'Category image', type: 'image' },
      { name: 'is_enabled', label: 'Visible on the website', type: 'checkbox' },
      { name: 'is_featured', label: 'Feature on the homepage', type: 'checkbox' },
      { name: 'seo_title', label: 'SEO title', type: 'text', max: 70 },
      { name: 'seo_description', label: 'SEO description', type: 'textarea', max: 170 },
    ],
  },
  colours: {
    key: 'colours', table: 'colours', title: 'Colour Studio', singular: 'colour', orderable: true,
    intro: 'Your colour library. A colour appears on a product only after you assign it in that product’s Colours & finishes tab.',
    columns: [{ name: 'hex', label: '', kind: 'swatch' }, { name: 'name', label: 'Name' }, { name: 'hex', label: 'HEX' }, { name: 'finish_name', label: 'Finish' }, { name: 'is_enabled', label: 'Enabled', ...yes }],
    searchable: ['name', 'hex'], deleteWarning: 'The colour will be removed from every product that uses it.',
    fields: [
      { name: 'name', label: 'Colour name', type: 'text', required: true, max: 60, placeholder: 'Emerald Green' },
      { name: 'hex', label: 'HEX value', type: 'colour', required: true },
      { name: 'finish_id', label: 'Default finish for this colour', type: 'select', optionsFrom: 'finishes', help: 'Chosen automatically when a customer picks this colour (if the product offers it).' },
      { name: 'is_enabled', label: 'Enabled', type: 'checkbox' },
    ],
  },
  finishes: {
    key: 'finishes', table: 'finishes', title: 'Finishes', singular: 'finish', orderable: true,
    intro: 'Finishes control how a surface reflects light in the 3D viewer. Roughness 0 is mirror-smooth, 1 is fully matte.',
    columns: [{ name: 'name', label: 'Name' }, { name: 'finish_type', label: 'Type' }, { name: 'roughness', label: 'Roughness' }, { name: 'metalness', label: 'Metalness' }, { name: 'is_enabled', label: 'Enabled', ...yes }],
    deleteWarning: 'The finish will be removed from every product that uses it.',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, max: 60 },
      { name: 'finish_type', label: 'Type', type: 'select', required: true, options: [
        { value: 'matte', label: 'Matte' }, { value: 'glossy', label: 'Glossy' }, { value: 'satin', label: 'Satin' }, { value: 'brushed_metallic', label: 'Brushed metallic' },
        { value: 'polished_metallic', label: 'Polished metallic' }, { value: 'textured', label: 'Textured' }, { value: 'custom', label: 'Custom' }] },
      { name: 'roughness', label: 'Roughness (0–1)', type: 'number', min: 0, max: 1, step: 0.01, required: true },
      { name: 'metalness', label: 'Metalness (0–1)', type: 'number', min: 0, max: 1, step: 0.01, required: true },
      { name: 'clearcoat', label: 'Clear coat (0–1)', type: 'number', min: 0, max: 1, step: 0.01, required: true, help: 'Adds a lacquer-like gloss layer.' },
      { name: 'description', label: 'Description', type: 'textarea', max: 300 },
      { name: 'is_enabled', label: 'Enabled', type: 'checkbox' },
    ],
  },
  whatsapp: {
    key: 'whatsapp', table: 'whatsapp_contacts', title: 'WhatsApp Contacts', singular: 'WhatsApp number', orderable: true,
    intro: 'Every WhatsApp button on the website uses these numbers. Product buttons use a number assigned to “Product enquiries”, otherwise the primary number. If every number is inactive, WhatsApp buttons are hidden.',
    columns: [{ name: 'label', label: 'Label' }, { name: 'display', label: 'Number' }, { name: 'enquiry_label', label: 'Used for' }, { name: 'is_primary', label: 'Primary', ...yes }, { name: 'is_active', label: 'Active', ...yes }],
    deleteWarning: 'Buttons that used this number will switch to the primary number.',
    fields: [
      { name: 'label', label: 'Label', type: 'text', required: true, max: 80, placeholder: 'Main business number' },
      { name: 'country_code', label: 'Country code', type: 'text', required: true, max: 4, placeholder: '91', help: 'Digits only, without +' },
      { name: 'phone_number', label: 'Phone number', type: 'text', required: true, max: 14, placeholder: '9428698786', help: 'Digits only, no spaces' },
      { name: 'enquiry_type', label: 'Used for', type: 'select', required: true, options: [{ value: 'general', label: 'General enquiries' }, { value: 'product', label: 'Product enquiries' }, { value: 'international', label: 'International enquiries' }, { value: 'custom', label: 'Custom / other' }] },
      { name: 'default_message', label: 'Default message', type: 'textarea', max: 500, help: 'Pre-filled text for general WhatsApp buttons. Product buttons write their own message with the customer’s selections.' },
      { name: 'is_primary', label: 'Primary number', type: 'checkbox', help: 'Only one number can be primary.' },
      { name: 'is_active', label: 'Active', type: 'checkbox' },
    ],
  },
  navigation: {
    key: 'navigation', table: 'navigation_items', title: 'Navigation', singular: 'link', orderable: true,
    intro: 'Links in the header menu and the footer columns.',
    columns: [{ name: 'location_label', label: 'Where' }, { name: 'label', label: 'Label' }, { name: 'href', label: 'Link' }, { name: 'is_enabled', label: 'Visible', ...yes }],
    fields: [
      { name: 'location', label: 'Where', type: 'select', required: true, options: [{ value: 'header', label: 'Header menu' }, { value: 'footer_explore', label: 'Footer — Explore' }, { value: 'footer_company', label: 'Footer — Company' }, { value: 'footer_legal', label: 'Footer — Legal' }] },
      { name: 'label', label: 'Label', type: 'text', required: true, max: 40 },
      { name: 'href', label: 'Link', type: 'url', required: true, help: 'A page on this site (e.g. /collections) or a full https:// address.' },
      { name: 'is_enabled', label: 'Visible', type: 'checkbox' },
    ],
  },
  inspiration: {
    key: 'inspiration', table: 'inspiration_collections', title: 'Inspiration', singular: 'collection', orderable: true,
    intro: 'Curated rooms such as Modern Living or Luxury Dining, each with a cover image and a set of products.',
    columns: [{ name: 'cover_url', label: '', kind: 'image' }, { name: 'title', label: 'Title' }, { name: 'product_count', label: 'Products' }, { name: 'is_enabled', label: 'Visible', ...yes }],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 120 },
      { name: 'slug', label: 'Web address (slug)', type: 'slug', slugFrom: 'title' },
      { name: 'description', label: 'Description', type: 'textarea', max: 500 },
      { name: 'cover_url', label: 'Cover image', type: 'image' },
      { name: 'product_ids', label: 'Products', type: 'multiselect', optionsFrom: 'products', wide: true },
      { name: 'is_enabled', label: 'Visible', type: 'checkbox' },
    ],
  },
  journal: {
    key: 'journal', table: 'journal_articles', title: 'Journal', singular: 'article', orderBy: { column: 'published_at', ascending: false },
    intro: 'Articles for the Journal. Write in Markdown: ## for a heading, **bold**, *italic*, - for lists, and ![description](image link) for photographs.',
    columns: [{ name: 'cover_url', label: '', kind: 'image' }, { name: 'title', label: 'Title' }, { name: 'status', label: 'Status', kind: 'status' }, { name: 'published_at', label: 'Date', kind: 'date' }],
    searchable: ['title', 'slug'],
    fields: [
      { name: 'title', label: 'Heading', type: 'text', required: true, max: 160, wide: true },
      { name: 'slug', label: 'Web address (slug)', type: 'slug', slugFrom: 'title' },
      { name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }] },
      { name: 'published_at', label: 'Publish date', type: 'datetime', help: 'Leave empty to use the moment you publish.' },
      { name: 'author', label: 'Author', type: 'text', max: 80 },
      { name: 'excerpt', label: 'Excerpt', type: 'textarea', max: 300, wide: true },
      { name: 'cover_url', label: 'Cover image', type: 'image' },
      { name: 'body', label: 'Article', type: 'markdown', wide: true },
      { name: 'related_product_ids', label: 'Related products', type: 'multiselect', optionsFrom: 'products', wide: true },
      { name: 'is_featured', label: 'Featured', type: 'checkbox' },
      { name: 'seo_title', label: 'SEO title', type: 'text', max: 70 },
      { name: 'seo_description', label: 'SEO description', type: 'textarea', max: 170 },
    ],
  },
  pages: {
    key: 'pages', table: 'website_pages', title: 'Website Pages', singular: 'page', orderable: true, canCreate: true,
    intro: 'About, Contact, FAQ, Privacy and Terms. Edits are saved as a draft; press Publish to put them live. Preview shows the draft first.',
    columns: [{ name: 'title', label: 'Title' }, { name: 'slug', label: 'Address' }, { name: 'status', label: 'Status', kind: 'status' }, { name: 'has_draft', label: 'Unpublished changes', ...yes }],
    deleteWarning: 'The page and its address will stop working.',
    fields: [
      { name: 'draft_title', label: 'Title', type: 'text', required: true, max: 120, wide: true },
      { name: 'slug', label: 'Web address (slug)', type: 'slug', slugFrom: 'draft_title', help: 'The page lives at /your-slug' },
      { name: 'layout', label: 'Layout', type: 'select', required: true, options: [{ value: 'standard', label: 'Standard' }, { value: 'editorial', label: 'Editorial (wider, larger text)' }, { value: 'legal', label: 'Legal' }] },
      { name: 'hero_image_url', label: 'Header image', type: 'image' },
      { name: 'draft_body', label: 'Content', type: 'markdown', wide: true },
      { name: 'seo_title', label: 'SEO title', type: 'text', max: 70 },
      { name: 'seo_description', label: 'SEO description', type: 'textarea', max: 170 },
    ],
  },
  enquiries: {
    key: 'enquiries', table: 'enquiries', title: 'Customer Enquiries', singular: 'enquiry', canCreate: false, orderBy: { column: 'created_at', ascending: false },
    intro: 'Messages sent through the website form. WhatsApp conversations happen in WhatsApp itself.',
    columns: [{ name: 'created_at', label: 'Received', kind: 'date' }, { name: 'name', label: 'Name' }, { name: 'contact', label: 'Contact' }, { name: 'product_name', label: 'Product' }, { name: 'status', label: 'Status', kind: 'status' }],
    searchable: ['name', 'phone', 'email', 'message'],
    fields: [
      { name: 'name', label: 'Name', type: 'readonly' }, { name: 'phone', label: 'Phone', type: 'readonly' }, { name: 'email', label: 'Email', type: 'readonly' },
      { name: 'city', label: 'City', type: 'readonly' }, { name: 'product_name', label: 'Product', type: 'readonly' }, { name: 'message', label: 'Message', type: 'readonly', wide: true },
      { name: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'new', label: 'New' }, { value: 'in_progress', label: 'In progress' }, { value: 'closed', label: 'Closed' }] },
      { name: 'notes', label: 'Private notes', type: 'textarea', max: 4000, wide: true },
    ],
  },
};
