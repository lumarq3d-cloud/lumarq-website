-- LUMARQ initial, editable configuration. Everything here can be changed in the dashboard.
-- Page copy is clearly marked placeholder text: replace it with real information in Website Pages.

insert into public.site_settings (key, value, is_public) values
('brand', '{"name":"LUMARQ","tagline":"Light, shaped into art.","logo_url":null,"copyright":"LUMARQ"}', true),
('theme', '{"ivory":"#F4F0E8","linen":"#EAE5DB","ink":"#20211F","graphite":"#65615A","champagne":"#C9AE83","amber":"#E6B878","charcoal":"#20211F","stone":"#B9B3A8"}', true),
('seo', '{"default_title":"LUMARQ — Light, shaped into art.","title_template":"%s · LUMARQ","description":"Contemporary designer lighting — pendant, wall, ceiling, table and floor lamps shaped into art.","og_image_url":null,"google_analytics_id":"","search_console_verification":""}', true),
('social', '{"instagram":"","facebook":"","pinterest":"","youtube":"","linkedin":""}', true),
('footer', '{"blurb":"Contemporary lighting, designed to shape atmosphere."}', true),
('catalogue', '{"products_per_page":24,"show_wishlist":true,"show_compare":true}', true),
('contact', '{"heading":"Talk to us on WhatsApp","text":"Share the lamp you like, the room it is for and any size or colour you have in mind. We reply on WhatsApp.","show_enquiry_form":true}', true)
on conflict (key) do nothing;

insert into public.finishes (name, finish_type, roughness, metalness, clearcoat, sort_order) values
('Matte',             'matte',             0.85, 0.00, 0.00, 1),
('Satin',             'satin',             0.55, 0.00, 0.10, 2),
('Glossy',            'glossy',            0.18, 0.00, 0.80, 3),
('Brushed metallic',  'brushed_metallic',  0.42, 0.85, 0.00, 4),
('Polished metallic', 'polished_metallic', 0.12, 1.00, 0.30, 5),
('Textured',          'textured',          0.95, 0.00, 0.00, 6)
on conflict (name) do nothing;

insert into public.colours (name, hex, finish_id, sort_order)
select v.name, v.hex, (select id from public.finishes where name = v.finish), v.ord
from (values
  ('Matte White',   '#F4F2EC', 'Matte', 1),
  ('Matte Black',   '#202020', 'Matte', 2),
  ('Champagne',     '#C9AE83', 'Satin', 3),
  ('Emerald Green', '#247653', 'Satin', 4),
  ('Burgundy',      '#762C3B', 'Satin', 5)
) as v(name, hex, finish, ord)
on conflict (name) do nothing;

insert into public.whatsapp_contacts (label, country_code, phone_number, enquiry_type, is_primary, is_active, default_message, sort_order)
values ('Main business number', '91', '9428698786', 'general', true, true,
        'Hello LUMARQ, I would like to know more about your lighting.', 1);

insert into public.categories (slug, name, description, sort_order, is_featured) values
('pendant-lighting', 'Pendant Lighting', 'Suspended forms that draw the eye upward and gather a room around them.', 1, true),
('wall-lighting',    'Wall Lighting',    'Light that grazes, washes and sculpts vertical surfaces.', 2, true),
('ceiling-lighting', 'Ceiling Lighting', 'Flush and semi-flush pieces for even, architectural light.', 3, true),
('table-lighting',   'Table Lighting',   'Intimate pools of light for desks, consoles and bedsides.', 4, true),
('floor-lighting',   'Floor Lighting',   'Tall sculptural pieces that anchor a corner.', 5, true)
on conflict (slug) do nothing;

insert into public.categories (slug, name, parent_id, sort_order)
select v.slug, v.name, (select id from public.categories where slug = v.parent), v.ord
from (values
  ('modern-pendant-lamps',     'Modern Pendant Lamps',     'pendant-lighting', 1),
  ('sculptural-pendant-lamps', 'Sculptural Pendant Lamps', 'pendant-lighting', 2),
  ('minimal-pendant-lamps',    'Minimal Pendant Lamps',    'pendant-lighting', 3),
  ('decorative-pendant-lamps', 'Decorative Pendant Lamps', 'pendant-lighting', 4),
  ('modern-wall-lamps',        'Modern Wall Lamps',        'wall-lighting', 1),
  ('bedside-wall-lamps',       'Bedside Wall Lamps',       'wall-lighting', 2),
  ('decorative-wall-lamps',    'Decorative Wall Lamps',    'wall-lighting', 3)
) as v(slug, name, parent, ord)
on conflict (slug) do nothing;

insert into public.homepage_sections (section_type, title, sort_order, is_enabled, content) values
('hero', 'Hero', 1, true, '{
  "eyebrow":"Contemporary lighting",
  "heading":"Light, shaped into art.",
  "text":"Discover lighting that transforms spaces, defines atmosphere and brings design to life.",
  "primary":{"label":"Explore Collection","href":"/collections"},
  "secondary":{"label":"Discover LUMARQ","href":"/about"},
  "image_url":null,"mobile_image_url":null,"video_url":null,
  "text_position":"left","overlay":0.35,"theme":"dark"}'),
('featured_categories', 'Featured categories', 2, true, '{"eyebrow":"Collections","heading":"Find the light for every room","intro":"","category_ids":[]}'),
('signature_collection', 'Signature collection', 3, true, '{"eyebrow":"Signature","heading":"The signature collection","intro":"Pieces that carry the LUMARQ point of view.","product_ids":[],"layout":"editorial"}'),
('design_philosophy', 'Design philosophy', 4, true, '{
  "eyebrow":"Design philosophy",
  "heading":"We begin with light, then shape the object around it.",
  "text":"Placeholder — describe how LUMARQ approaches form, material and light. Edit this in Homepage Studio.",
  "pillars":[{"title":"Form","text":"Placeholder — a line about silhouette and proportion."},{"title":"Material","text":"Placeholder — a line about the materials you work with."},{"title":"Light","text":"Placeholder — a line about the quality of light."}],
  "image_url":null}'),
('interiors', 'Lighting in interiors', 5, true, '{"eyebrow":"In the room","heading":"Lighting in interiors","intro":"Curated rooms and the pieces that light them.","collection_ids":[]}'),
('new_arrivals', 'New arrivals', 6, true, '{"eyebrow":"Just in","heading":"New arrivals","limit":6}'),
('journal_preview', 'Journal preview', 7, true, '{"eyebrow":"Journal","heading":"Notes on light and space","limit":3}'),
('brand_story', 'Brand introduction', 8, true, '{"eyebrow":"About","heading":"LUMARQ","text":"Placeholder — a short introduction to LUMARQ: who you are and what you make. Edit this in Homepage Studio.","image_url":null,"link":{"label":"Read our story","href":"/about"}}'),
('whatsapp_cta', 'WhatsApp enquiry', 9, true, '{"heading":"Have a space in mind?","text":"Send us a message on WhatsApp with the lamp you like or the room you are lighting.","button_label":"Chat on WhatsApp"}');

insert into public.website_pages (slug, title, layout, body, status, sort_order) values
('about', 'About LUMARQ', 'editorial',
'**Placeholder page.** Replace this text in *Dashboard → Website Pages → About* with LUMARQ''s real story.

## What we make

LUMARQ designs contemporary lighting: pendant, wall, ceiling, table and floor lamps, and custom pieces.

## How we work

Describe your design process, materials and the way you work with clients here.', 'published', 1),
('contact', 'Contact', 'standard',
'The quickest way to reach LUMARQ is WhatsApp. Tell us which lamp interests you, the room it is for, and any size or colour preferences.', 'published', 2),
('faq', 'Frequently asked questions', 'standard',
'**Placeholder page.** Add your real answers in *Dashboard → Website Pages → FAQ*.

## How do I place an enquiry?

Open any product and press **Enquire on WhatsApp**. The message is prepared with your selections; you review it and send it yourself.

## Can I request a custom colour or size?

Add your answer here.', 'published', 3),
('privacy', 'Privacy policy', 'legal',
'**Placeholder policy — have this reviewed before launch.**

## What we collect

If you send an enquiry through the form we store the details you enter (name, phone, email, message) to reply to you. WhatsApp conversations happen in WhatsApp and are governed by WhatsApp''s own policy.

## Saved items

Wishlist, comparison and recently viewed items are stored only in your own browser.

## Contact

Ask us anything about your data on WhatsApp.', 'published', 4),
('terms', 'Terms of use', 'legal',
'**Placeholder terms — have these reviewed before launch.**

Product images, 3D views and colours are representations; finished pieces may vary. Enquiries are not orders; details are confirmed with you directly.', 'published', 5);

insert into public.navigation_items (location, label, href, sort_order) values
('header', 'Collections', '/collections', 1),
('header', 'Inspiration', '/inspiration', 2),
('header', 'Journal', '/journal', 3),
('header', 'About', '/about', 4),
('header', 'Contact', '/contact', 5),
('footer_explore', 'All collections', '/collections', 1),
('footer_explore', 'Inspiration', '/inspiration', 2),
('footer_explore', 'Journal', '/journal', 3),
('footer_explore', 'Saved lamps', '/saved', 4),
('footer_company', 'About', '/about', 1),
('footer_company', 'Contact', '/contact', 2),
('footer_company', 'FAQ', '/faq', 3),
('footer_legal', 'Privacy', '/privacy', 1),
('footer_legal', 'Terms', '/terms', 2);
