import type { Field } from './resources';
const link = (p: string, l: string): Field[] => [{ name: `${p}.label`, label: `${l} — text`, type: 'text', max: 40 }, { name: `${p}.href`, label: `${l} — link`, type: 'url' }];
const head: Field[] = [{ name: 'eyebrow', label: 'Small label above heading', type: 'text', max: 60 }, { name: 'heading', label: 'Heading', type: 'text', max: 140, wide: true }];

export const SECTION_TYPES: Record<string, { label: string; help: string; fields: Field[] }> = {
  hero: { label: 'Hero', help: 'The full-screen first impression.', fields: [
    ...head, { name: 'text', label: 'Description', type: 'textarea', max: 300 }, ...link('primary', 'Main button'), ...link('secondary', 'Second button'),
    { name: 'image_url', label: 'Desktop image', type: 'image', help: 'Landscape, at least 2400 px wide.' },
    { name: 'mobile_image_url', label: 'Mobile image (optional)', type: 'image', help: 'Portrait. Falls back to the desktop image.' },
    { name: 'video_url', label: 'Background video link (optional)', type: 'url', help: 'An MP4 uploaded in the Media Library. Hidden for visitors who prefer reduced motion.' },
    { name: 'text_position', label: 'Text position', type: 'select', options: [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' }] },
    { name: 'overlay', label: 'Darkening overlay (0–0.8)', type: 'number', min: 0, max: 0.8, step: 0.05 },
    { name: 'theme', label: 'Background', type: 'select', options: [{ value: 'dark', label: 'Dark (night stage)' }, { value: 'light', label: 'Light' }] } ] },
  featured_categories: { label: 'Featured categories', help: 'Leave the list empty to show categories marked “Feature on homepage”.', fields: [...head, { name: 'intro', label: 'Introduction', type: 'textarea', max: 300 }, { name: 'category_ids', label: 'Categories (in order)', type: 'multiselect', optionsFrom: 'categories' }] },
  signature_collection: { label: 'Signature collection', help: 'Leave empty to show products marked “Signature / featured”.', fields: [...head, { name: 'intro', label: 'Introduction', type: 'textarea', max: 300 }, { name: 'product_ids', label: 'Products (in order, up to 5)', type: 'multiselect', optionsFrom: 'products' }] },
  design_philosophy: { label: 'Design philosophy', help: '', fields: [...head, { name: 'text', label: 'Text', type: 'textarea', max: 800 },
    ...[0, 1, 2].flatMap((i) => [{ name: `pillars.${i}.title`, label: `Pillar ${i + 1} — title`, type: 'text' as const, max: 40 }, { name: `pillars.${i}.text`, label: `Pillar ${i + 1} — text`, type: 'textarea' as const, max: 200 }]),
    { name: 'image_url', label: 'Image', type: 'image' }] },
  interiors: { label: 'Lighting in interiors', help: 'Leave empty to show all visible Inspiration collections.', fields: [...head, { name: 'intro', label: 'Introduction', type: 'textarea', max: 300 }, { name: 'collection_ids', label: 'Collections', type: 'multiselect', optionsFrom: 'collections' }] },
  new_arrivals: { label: 'New arrivals', help: 'Shows recently published products automatically, “New arrival” products first.', fields: [...head, { name: 'limit', label: 'How many', type: 'number', min: 2, max: 12 }] },
  journal_preview: { label: 'Journal preview', help: 'Shows the latest published articles.', fields: [...head, { name: 'limit', label: 'How many', type: 'number', min: 1, max: 6 }] },
  brand_story: { label: 'Brand introduction', help: '', fields: [...head, { name: 'text', label: 'Text', type: 'textarea', max: 800 }, { name: 'image_url', label: 'Image', type: 'image' }, ...link('link', 'Button')] },
  whatsapp_cta: { label: 'WhatsApp enquiry', help: 'Uses your primary WhatsApp number. Hidden if no number is active.', fields: [{ name: 'heading', label: 'Heading', type: 'text', max: 120 }, { name: 'text', label: 'Text', type: 'textarea', max: 300 }, { name: 'button_label', label: 'Button text', type: 'text', max: 40 }] },
  rich_text: { label: 'Text block', help: 'A free text section.', fields: [{ name: 'heading', label: 'Heading', type: 'text', max: 140 }, { name: 'body', label: 'Content', type: 'markdown' }] },
};

export function flatten(obj: Record<string, unknown>, prefix = '', out: Record<string, unknown> = {}) {
  for (const [k, v] of Object.entries(obj || {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v as Record<string, unknown>, key, out);
    else if (Array.isArray(v) && v.length && typeof v[0] === 'object') v.forEach((item, i) => flatten(item as Record<string, unknown>, `${key}.${i}`, out));
    else out[key] = v;
  }
  return out;
}
export function unflatten(flat: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [path, v] of Object.entries(flat)) {
    const parts = path.split('.'); let cur: Record<string, unknown> = out;
    parts.forEach((p, i) => {
      if (i === parts.length - 1) { cur[p] = v; return; }
      const nextIsIndex = /^\d+$/.test(parts[i + 1]);
      cur[p] = cur[p] ?? (nextIsIndex ? [] : {});
      cur = cur[p] as Record<string, unknown>;
    });
  }
  return out;
}
