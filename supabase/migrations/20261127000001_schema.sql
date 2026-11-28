-- LUMARQ core schema
-- All catalogue and content data lives here. Row-level security is enabled on every table
-- (see 20261127000002_security.sql).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------
create table public.admin_profiles (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  email       text not null unique,
  role        text not null default 'owner' check (role in ('owner','editor')),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Site settings (brand, theme tokens, SEO defaults, social links, footer)
-- ---------------------------------------------------------------------------
create table public.site_settings (
  key         text primary key,
  value       jsonb not null default '{}'::jsonb,
  is_public   boolean not null default true,
  updated_at  timestamptz not null default now()
);
create trigger trg_site_settings_updated before update on public.site_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create table public.categories (
  id              uuid primary key default gen_random_uuid(),
  parent_id       uuid references public.categories(id) on delete restrict,
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name            text not null check (length(name) between 1 and 120),
  description     text,
  image_url       text,
  sort_order      integer not null default 0,
  is_enabled      boolean not null default true,
  is_featured     boolean not null default false,
  seo_title       text,
  seo_description text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
create index categories_parent_idx on public.categories(parent_id, sort_order);
create trigger trg_categories_updated before update on public.categories
  for each row execute function public.set_updated_at();

create table public.finishes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  finish_type text not null default 'matte'
              check (finish_type in ('matte','glossy','satin','brushed_metallic','polished_metallic','textured','custom')),
  roughness   numeric(4,3) not null default 0.8 check (roughness between 0 and 1),
  metalness   numeric(4,3) not null default 0   check (metalness between 0 and 1),
  clearcoat   numeric(4,3) not null default 0   check (clearcoat between 0 and 1),
  description text,
  is_enabled  boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger trg_finishes_updated before update on public.finishes
  for each row execute function public.set_updated_at();

create table public.colours (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  hex         text not null check (hex ~ '^#[0-9A-Fa-f]{6}$'),
  finish_id   uuid references public.finishes(id) on delete set null,
  is_enabled  boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger trg_colours_updated before update on public.colours
  for each row execute function public.set_updated_at();

create table public.products (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  code              text unique,
  name              text not null check (length(name) between 1 and 160),
  short_description text,
  long_description  text,
  category_id       uuid references public.categories(id) on delete set null,
  subcategory_id    uuid references public.categories(id) on delete set null,
  tags              text[] not null default '{}',
  is_featured       boolean not null default false,
  is_new_arrival    boolean not null default false,
  is_demo           boolean not null default false,
  status            text not null default 'draft' check (status in ('draft','published')),
  availability      text not null default 'made_to_order'
                    check (availability in ('in_stock','made_to_order','limited','out_of_stock','discontinued')),
  price             numeric(12,2) check (price is null or price >= 0),
  price_currency    text not null default 'INR',
  show_price        boolean not null default false,
  dimension_unit    text not null default 'mm' check (dimension_unit in ('mm','cm','in')),
  height            numeric(10,2) check (height is null or height > 0),
  width             numeric(10,2) check (width is null or width > 0),
  depth             numeric(10,2) check (depth is null or depth > 0),
  diameter          numeric(10,2) check (diameter is null or diameter > 0),
  weight_kg         numeric(10,3) check (weight_kg is null or weight_kg > 0),
  cable_length      numeric(10,2) check (cable_length is null or cable_length > 0),
  custom_dimensions jsonb not null default '[]'::jsonb,
  installation_type text,
  material_summary  text,
  model_settings    jsonb not null default '{}'::jsonb,
  enquiry_type      text not null default 'product',
  seo_title         text,
  seo_description   text,
  sort_order        integer not null default 0,
  published_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index products_status_published_idx on public.products(status, published_at desc);
create index products_category_idx on public.products(category_id, status);
create index products_subcategory_idx on public.products(subcategory_id, status);
create index products_featured_idx on public.products(is_featured) where is_featured;
create index products_search_idx on public.products
  using gin (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(short_description,'') || ' ' || coalesce(code,'')));
create trigger trg_products_updated before update on public.products
  for each row execute function public.set_updated_at();

-- Publishing sets published_at once
create or replace function public.products_publish_stamp() returns trigger
language plpgsql as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end $$;
create trigger trg_products_publish before insert or update on public.products
  for each row execute function public.products_publish_stamp();

create table public.product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products(id) on delete cascade,
  media_type   text not null default 'image' check (media_type in ('image','video')),
  storage_path text not null,
  url          text not null,
  thumb_url    text,
  width        integer,
  height       integer,
  alt          text,
  caption      text,
  colour_id    uuid references public.colours(id) on delete set null,
  sort_order   integer not null default 0,
  is_main      boolean not null default false,
  created_at   timestamptz not null default now()
);
create index product_images_product_idx on public.product_images(product_id, sort_order);
create unique index product_images_one_main on public.product_images(product_id) where is_main;

create table public.product_models (
  id             uuid primary key default gen_random_uuid(),
  product_id     uuid not null references public.products(id) on delete cascade,
  format         text not null check (format in ('stl','glb','gltf')),
  role           text not null check (role in ('original','display')),
  bucket         text not null check (bucket in ('public-media','private-originals')),
  storage_path   text not null,
  url            text,
  file_name      text,
  size_bytes     bigint,
  status         text not null default 'uploaded' check (status in ('uploaded','processing','ready','failed')),
  error          text,
  triangle_count integer,
  bbox           jsonb,
  source_model_id uuid references public.product_models(id) on delete set null,
  recolour_materials text[] not null default '{}',
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index product_models_product_idx on public.product_models(product_id, role);
create trigger trg_product_models_updated before update on public.product_models
  for each row execute function public.set_updated_at();

create table public.product_colours (
  product_id uuid not null references public.products(id) on delete cascade,
  colour_id  uuid not null references public.colours(id) on delete cascade,
  is_default boolean not null default false,
  sort_order integer not null default 0,
  primary key (product_id, colour_id)
);
create unique index product_colours_one_default on public.product_colours(product_id) where is_default;

create table public.product_finishes (
  product_id uuid not null references public.products(id) on delete cascade,
  finish_id  uuid not null references public.finishes(id) on delete cascade,
  is_default boolean not null default false,
  sort_order integer not null default 0,
  primary key (product_id, finish_id)
);
create unique index product_finishes_one_default on public.product_finishes(product_id) where is_default;

create table public.product_variants (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products(id) on delete cascade,
  variant_type text not null check (variant_type in ('size','material','cable_length','installation')),
  label        text not null,
  details      text,
  height       numeric(10,2),
  width        numeric(10,2),
  diameter     numeric(10,2),
  is_default   boolean not null default false,
  sort_order   integer not null default 0
);
create index product_variants_product_idx on public.product_variants(product_id, variant_type, sort_order);

create table public.product_specifications (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  spec_group text not null default 'technical'
             check (spec_group in ('materials','finish','technical','installation','care')),
  label      text not null,
  value      text not null,
  sort_order integer not null default 0
);
create index product_specs_product_idx on public.product_specifications(product_id, spec_group, sort_order);

create table public.product_files (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products(id) on delete cascade,
  label        text not null,
  file_kind    text not null default 'pdf' check (file_kind in ('pdf','video','other')),
  bucket       text not null check (bucket in ('public-media','private-originals')),
  storage_path text not null,
  url          text,
  size_bytes   bigint,
  is_public    boolean not null default false,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now()
);
create index product_files_product_idx on public.product_files(product_id);

create table public.product_relations (
  product_id uuid not null references public.products(id) on delete cascade,
  related_id uuid not null references public.products(id) on delete cascade,
  sort_order integer not null default 0,
  primary key (product_id, related_id),
  check (product_id <> related_id)
);

-- ---------------------------------------------------------------------------
-- Media library (every uploaded file, for reuse and alt text)
-- ---------------------------------------------------------------------------
create table public.media_assets (
  id           uuid primary key default gen_random_uuid(),
  bucket       text not null,
  storage_path text not null unique,
  url          text,
  thumb_url    text,
  mime_type    text,
  size_bytes   bigint,
  width        integer,
  height       integer,
  alt          text,
  folder       text not null default 'general',
  created_at   timestamptz not null default now()
);
create index media_assets_folder_idx on public.media_assets(folder, created_at desc);

-- ---------------------------------------------------------------------------
-- Content
-- ---------------------------------------------------------------------------
create table public.homepage_sections (
  id            uuid primary key default gen_random_uuid(),
  section_type  text not null check (section_type in
                ('hero','featured_categories','signature_collection','design_philosophy','interiors',
                 'new_arrivals','journal_preview','brand_story','whatsapp_cta','rich_text')),
  title         text not null,
  sort_order    integer not null default 0,
  is_enabled    boolean not null default true,
  content       jsonb not null default '{}'::jsonb,
  draft_content jsonb,
  updated_at    timestamptz not null default now()
);
create trigger trg_homepage_sections_updated before update on public.homepage_sections
  for each row execute function public.set_updated_at();

create table public.website_pages (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title           text not null,
  layout          text not null default 'standard' check (layout in ('standard','editorial','legal')),
  hero_image_url  text,
  body            text not null default '',
  draft_title     text,
  draft_body      text,
  status          text not null default 'draft' check (status in ('draft','published')),
  seo_title       text,
  seo_description text,
  sort_order      integer not null default 0,
  updated_at      timestamptz not null default now()
);
create trigger trg_website_pages_updated before update on public.website_pages
  for each row execute function public.set_updated_at();

create table public.journal_articles (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title            text not null,
  excerpt          text,
  cover_url        text,
  body             text not null default '',
  author           text,
  status           text not null default 'draft' check (status in ('draft','published')),
  published_at     timestamptz,
  reading_minutes  integer,
  is_featured      boolean not null default false,
  is_demo          boolean not null default false,
  related_product_ids uuid[] not null default '{}',
  seo_title        text,
  seo_description  text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index journal_status_idx on public.journal_articles(status, published_at desc);
create trigger trg_journal_updated before update on public.journal_articles
  for each row execute function public.set_updated_at();

create table public.inspiration_collections (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title       text not null,
  description text,
  cover_url   text,
  product_ids uuid[] not null default '{}',
  is_enabled  boolean not null default true,
  is_demo     boolean not null default false,
  sort_order  integer not null default 0,
  updated_at  timestamptz not null default now()
);
create trigger trg_inspiration_updated before update on public.inspiration_collections
  for each row execute function public.set_updated_at();

create table public.navigation_items (
  id         uuid primary key default gen_random_uuid(),
  location   text not null check (location in ('header','footer_explore','footer_company','footer_legal')),
  label      text not null,
  href       text not null check (href ~ '^(/|https://)'),
  sort_order integer not null default 0,
  is_enabled boolean not null default true
);
create index navigation_location_idx on public.navigation_items(location, sort_order);

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table public.whatsapp_contacts (
  id              uuid primary key default gen_random_uuid(),
  label           text not null,
  country_code    text not null check (country_code ~ '^[0-9]{1,4}$'),
  phone_number    text not null check (phone_number ~ '^[0-9]{4,14}$'),
  enquiry_type    text not null default 'general' check (enquiry_type in ('general','product','international','custom')),
  is_primary      boolean not null default false,
  is_active       boolean not null default true,
  default_message text,
  sort_order      integer not null default 0,
  updated_at      timestamptz not null default now()
);
create unique index whatsapp_one_primary on public.whatsapp_contacts(is_primary) where is_primary;
create trigger trg_whatsapp_updated before update on public.whatsapp_contacts
  for each row execute function public.set_updated_at();

create table public.enquiries (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 1 and 120),
  phone       text check (phone is null or length(phone) <= 32),
  email       text check (email is null or length(email) <= 200),
  city        text,
  message     text not null check (length(message) between 1 and 4000),
  product_id  uuid references public.products(id) on delete set null,
  selections  jsonb not null default '{}'::jsonb,
  status      text not null default 'new' check (status in ('new','in_progress','closed')),
  notes       text,
  ip_hash     text,
  created_at  timestamptz not null default now()
);
create index enquiries_status_idx on public.enquiries(status, created_at desc);

-- ---------------------------------------------------------------------------
-- System
-- ---------------------------------------------------------------------------
create table public.activity_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  actor_email text,
  action      text not null,
  entity_type text,
  entity_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index activity_created_idx on public.activity_logs(created_at desc);

create table public.backup_records (
  id            uuid primary key default gen_random_uuid(),
  trigger_kind  text not null default 'manual' check (trigger_kind in ('manual','scheduled')),
  status        text not null default 'running' check (status in ('running','completed','failed')),
  phase         text,
  files_total   integer not null default 0,
  files_done    integer not null default 0,
  bytes_done    bigint not null default 0,
  drive_folder_id text,
  cursor        jsonb not null default '{}'::jsonb,
  error         text,
  started_by    text,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz
);
create index backup_started_idx on public.backup_records(started_at desc);

create table public.backup_file_map (
  source_key    text primary key,
  drive_file_id text not null,
  fingerprint   text not null,
  updated_at    timestamptz not null default now()
);

create table public.integration_tokens (
  provider       text primary key,
  account_email  text,
  encrypted_refresh_token text not null,
  scope          text,
  root_folder_id text,
  folder_ids     jsonb not null default '{}'::jsonb,
  schedule       text not null default 'off' check (schedule in ('off','daily','weekly')),
  connected_at   timestamptz not null default now()
);

create table public.login_attempts (
  id         bigint generated always as identity primary key,
  key_hash   text not null,
  success    boolean not null,
  created_at timestamptz not null default now()
);
create index login_attempts_key_idx on public.login_attempts(key_hash, created_at desc);

create table public.rate_limits (
  bucket     text not null,
  key_hash   text not null,
  created_at timestamptz not null default now()
);
create index rate_limits_idx on public.rate_limits(bucket, key_hash, created_at desc);
