-- LUMARQ security: row-level security, grants, storage buckets and policies.
-- Principle: visitors read only published/enabled content; only users listed in
-- admin_profiles may write; system tables are reachable only with the service key.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_profiles where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Bootstrap helper: make an existing Auth user an administrator.
-- Only callable with the service key or from the SQL editor.
create or replace function public.grant_admin(p_email text, p_role text default 'owner') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then
    raise exception 'No Auth user with email %. Create or invite the user first.', p_email;
  end if;
  insert into public.admin_profiles(user_id, email, role) values (v_id, lower(p_email), p_role)
  on conflict (user_id) do update set role = excluded.role;
  return v_id;
end $$;
revoke all on function public.grant_admin(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'admin_profiles','site_settings','categories','finishes','colours','products','product_images',
    'product_models','product_colours','product_finishes','product_variants','product_specifications',
    'product_files','product_relations','media_assets','homepage_sections','website_pages',
    'journal_articles','inspiration_collections','navigation_items','whatsapp_contacts','enquiries',
    'activity_logs','backup_records','backup_file_map','integration_tokens','login_attempts','rate_limits']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- Admin full access on every content table
do $$
declare t text;
begin
  foreach t in array array[
    'site_settings','categories','finishes','colours','products','product_images','product_models',
    'product_colours','product_finishes','product_variants','product_specifications','product_files',
    'product_relations','media_assets','homepage_sections','website_pages','journal_articles',
    'inspiration_collections','navigation_items','whatsapp_contacts','enquiries']
  loop
    execute format(
      'create policy admin_all on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- Admin profiles: each admin can read their own row; changes go through grant_admin()
create policy admin_profiles_self on public.admin_profiles for select to authenticated
  using (user_id = (select auth.uid()));

-- Activity log: admins read and append; nobody edits history
create policy activity_admin_read on public.activity_logs for select to authenticated using ((select public.is_admin()));
create policy activity_admin_insert on public.activity_logs for insert to authenticated with check ((select public.is_admin()));

-- Backups: admins can read history; writes happen server-side with the service key
create policy backups_admin_read on public.backup_records for select to authenticated using ((select public.is_admin()));
-- backup_file_map, integration_tokens, login_attempts, rate_limits: no policies => service key only.

-- ---------------------------------------------------------------------------
-- Public read policies
-- ---------------------------------------------------------------------------
create policy public_read on public.site_settings for select to anon, authenticated using (is_public);
create policy public_read on public.categories for select to anon, authenticated using (is_enabled);
create policy public_read on public.finishes for select to anon, authenticated using (is_enabled);
create policy public_read on public.colours for select to anon, authenticated using (is_enabled);
create policy public_read on public.products for select to anon, authenticated using (status = 'published');

create policy public_read on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy public_read on public.product_models for select to anon, authenticated
  using (role = 'display' and status = 'ready' and is_active and bucket = 'public-media'
         and exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy public_read on public.product_colours for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy public_read on public.product_finishes for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy public_read on public.product_variants for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy public_read on public.product_specifications for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy public_read on public.product_files for select to anon, authenticated
  using (is_public and bucket = 'public-media'
         and exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy public_read on public.product_relations for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published')
     and exists (select 1 from public.products p where p.id = related_id and p.status = 'published'));

create policy public_read on public.homepage_sections for select to anon, authenticated using (is_enabled);
create policy public_read on public.website_pages for select to anon, authenticated using (status = 'published');
create policy public_read on public.journal_articles for select to anon, authenticated using (status = 'published');
create policy public_read on public.inspiration_collections for select to anon, authenticated using (is_enabled);
create policy public_read on public.navigation_items for select to anon, authenticated using (is_enabled);
create policy public_read on public.whatsapp_contacts for select to anon, authenticated using (is_active);
-- enquiries: no public policy. Visitors submit through the server API, which validates and rate-limits.

-- System tables are never exposed to browser roles
revoke all on public.backup_file_map, public.integration_tokens, public.login_attempts, public.rate_limits
  from anon, authenticated;
revoke insert, update, delete on public.activity_logs from anon;
revoke all on public.enquiries from anon;
revoke all on public.admin_profiles from anon;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('public-media', 'public-media', true, 52428800,
   array['image/jpeg','image/png','image/webp','image/avif','image/svg+xml','video/mp4','video/webm',
         'model/gltf-binary','model/gltf+json','application/octet-stream','application/pdf']),
  ('private-originals', 'private-originals', false, 104857600,
   array['model/stl','application/sla','application/vnd.ms-pki.stl','application/octet-stream',
         'model/gltf-binary','model/gltf+json','application/pdf','image/jpeg','image/png','image/webp',
         'image/avif','application/json','text/plain'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy lumarq_admin_read on storage.objects for select to authenticated
  using (bucket_id in ('public-media','private-originals') and (select public.is_admin()));
create policy lumarq_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('public-media','private-originals') and (select public.is_admin()));
create policy lumarq_admin_update on storage.objects for update to authenticated
  using (bucket_id in ('public-media','private-originals') and (select public.is_admin()))
  with check (bucket_id in ('public-media','private-originals') and (select public.is_admin()));
create policy lumarq_admin_delete on storage.objects for delete to authenticated
  using (bucket_id in ('public-media','private-originals') and (select public.is_admin()));
-- Public files in public-media are served through the public object URL; private-originals has no public access.
