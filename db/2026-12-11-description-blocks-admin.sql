-- Property Description editor (admin/description.html)
-- 1) allow a 'heading' block type
-- 2) let signed-in admins (profiles.role = 'admin') write description rows,
--    see draft listings, and upload photos. The public key stays read-only.

create or replace function public.property_description_blocks_ins() returns trigger language plpgsql as $$
begin
  if coalesce(new.block,'text') not in ('heading','text','image','video') then
    raise exception 'block must be one of: heading, text, image, video (got %)', new.block;
  end if;
  insert into public.property_details (property_id, category, key, value, caption, sort_order)
  values (new.property_id, 'description', coalesce(new.block,'text'),
          new.content, new.caption, coalesce(new.sort_order,0))
  returning id into new.id;
  return new;
end $$;

create or replace function public.property_description_blocks_upd() returns trigger language plpgsql as $$
begin
  if coalesce(new.block,'text') not in ('heading','text','image','video') then
    raise exception 'block must be one of: heading, text, image, video (got %)', new.block;
  end if;
  update public.property_details
     set property_id = new.property_id,
         key         = coalesce(new.block,'text'),
         value       = new.content,
         caption     = new.caption,
         sort_order  = coalesce(new.sort_order,0)
   where id = old.id;
  return new;
end $$;

create policy property_details_admin_insert on public.property_details
  for insert to authenticated with check (public.app_role() = 'admin');
create policy property_details_admin_update on public.property_details
  for update to authenticated using (public.app_role() = 'admin') with check (public.app_role() = 'admin');
create policy property_details_admin_delete on public.property_details
  for delete to authenticated using (public.app_role() = 'admin');

create policy properties_admin_read on public.properties
  for select to authenticated using (public.app_role() = 'admin');

create policy media_admin_upload on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.app_role() = 'admin');

-- 3) Features & Amenities: an optional photo and caption per item
alter table public.property_features add column if not exists image_url text;
alter table public.property_features add column if not exists caption text;

create policy property_features_admin_insert on public.property_features
  for insert to authenticated with check (public.app_role() = 'admin');
create policy property_features_admin_update on public.property_features
  for update to authenticated using (public.app_role() = 'admin') with check (public.app_role() = 'admin');
create policy property_features_admin_delete on public.property_features
  for delete to authenticated using (public.app_role() = 'admin');
