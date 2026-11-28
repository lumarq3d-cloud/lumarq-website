import type { Field } from './resources';
// Site settings forms (stored in site_settings as JSON per key).
export const SETTINGS: Record<string, { title: string; intro: string; fields: Field[] }> = {
  brand: { title: 'Brand', intro: 'Name, tagline and logo used across the website.', fields: [
    { name: 'name', label: 'Brand name', type: 'text', required: true, max: 60 },
    { name: 'tagline', label: 'Tagline', type: 'text', required: true, max: 120 },
    { name: 'logo_url', label: 'Logo (optional)', type: 'image', help: 'Upload a transparent PNG or SVG-like PNG at least 280 px wide. Without a logo the name is set in the brand typeface.' },
    { name: 'copyright', label: 'Copyright holder', type: 'text', max: 120 } ] },
  theme: { title: 'Brand colours', intro: 'The website colour system. Keep text colours dark enough to stay readable on the backgrounds.', fields: [
    { name: 'ivory', label: 'Primary background', type: 'colour', required: true }, { name: 'linen', label: 'Secondary background', type: 'colour', required: true },
    { name: 'ink', label: 'Primary text', type: 'colour', required: true }, { name: 'graphite', label: 'Secondary text', type: 'colour', required: true },
    { name: 'champagne', label: 'Accent (champagne)', type: 'colour', required: true }, { name: 'amber', label: 'Warm glow (amber)', type: 'colour', required: true },
    { name: 'charcoal', label: 'Dark background', type: 'colour', required: true }, { name: 'stone', label: 'Muted (stone)', type: 'colour', required: true } ] },
  social: { title: 'Social links', intro: 'Full https:// links. Empty links are hidden.', fields: ['instagram', 'facebook', 'pinterest', 'youtube', 'linkedin'].map((k) => ({ name: k, label: k[0].toUpperCase() + k.slice(1), type: 'url' as const })) },
  footer: { title: 'Footer', intro: 'Short text under the logo in the footer.', fields: [{ name: 'blurb', label: 'Footer text', type: 'textarea', max: 300 }] },
  contact: { title: 'Contact page', intro: 'Text beside the WhatsApp buttons on the Contact page.', fields: [
    { name: 'heading', label: 'Heading', type: 'text', max: 80 }, { name: 'text', label: 'Text', type: 'textarea', max: 400 },
    { name: 'show_enquiry_form', label: 'Show the enquiry form', type: 'checkbox' } ] },
  catalogue: { title: 'Catalogue', intro: 'Listing options.', fields: [{ name: 'products_per_page', label: 'Products per page', type: 'number', min: 6, max: 96, required: true }] },
  seo: { title: 'SEO defaults', intro: 'Used when a page has no SEO text of its own.', fields: [
    { name: 'default_title', label: 'Homepage title', type: 'text', required: true, max: 70 },
    { name: 'title_template', label: 'Title pattern', type: 'text', required: true, max: 60, help: '%s is replaced by the page title, e.g. “%s · LUMARQ”.' },
    { name: 'description', label: 'Default description', type: 'textarea', max: 170 },
    { name: 'og_image_url', label: 'Social sharing image', type: 'image', help: '1200 × 630 px works best.' },
    { name: 'google_analytics_id', label: 'Google Analytics ID', type: 'text', max: 20, help: 'Starts with G-. Leave empty to turn analytics off.' },
    { name: 'search_console_verification', label: 'Google Search Console verification code', type: 'text', max: 100, help: 'The content value of the HTML tag Google gives you.' } ] },
};
