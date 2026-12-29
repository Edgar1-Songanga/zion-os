begin;

alter table public.profiles
  add column if not exists cover_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resa-profile-covers',
  'resa-profile-covers',
  false,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.resa_can_view_profile_cover(p_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private, pg_temp
as $function$
  select auth.uid() is not null
    and exists (
      select 1
      from public.profiles p
      where p.id = p_owner_id
        and (
          p.id = auth.uid()
          or private.resa_profile_visibility_allowed(
            auth.uid(),
            p.id,
            coalesce(p.privacy->>'profile_visibility', 'friends')
          )
        )
    );
$function$;

revoke all on function private.resa_can_view_profile_cover(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.resa_can_view_profile_cover(uuid) to authenticated;

drop policy if exists resa_profile_covers_owner_upload on storage.objects;
create policy resa_profile_covers_owner_upload
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'resa-profile-covers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and storage.filename(name) ~ '^cover-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-[0-9]{13}[.](jpg|jpeg|png|webp)$'
);

drop policy if exists resa_profile_covers_visible_read on storage.objects;
create policy resa_profile_covers_visible_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'resa-profile-covers'
  and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    then private.resa_can_view_profile_cover(((storage.foldername(name))[1])::uuid)
    else false
  end
);

drop policy if exists resa_profile_covers_owner_delete on storage.objects;
create policy resa_profile_covers_owner_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'resa-profile-covers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.cover_path = name
  )
);

create or replace function private.resa_profile_cover_path_internal(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, private, pg_temp
as $function$
  select case
    when p.id = auth.uid()
      or private.resa_profile_visibility_allowed(
        auth.uid(),
        p.id,
        coalesce(p.privacy->>'profile_visibility', 'friends')
      )
    then p.cover_path
    else null
  end
  from public.profiles p
  where p.id = p_user_id
    and auth.uid() is not null;
$function$;

revoke all on function private.resa_profile_cover_path_internal(uuid) from public, anon;
grant execute on function private.resa_profile_cover_path_internal(uuid) to authenticated;

create or replace function public.resa_profile_cover_path(p_user_id uuid)
returns text
language sql
stable
security invoker
set search_path = pg_catalog, public, private, pg_temp
as $function$
  select private.resa_profile_cover_path_internal(p_user_id);
$function$;

revoke all on function public.resa_profile_cover_path(uuid) from public, anon;
grant execute on function public.resa_profile_cover_path(uuid) to authenticated;


create or replace function private.resa_profile_engagement_stats_internal(p_user_id uuid)
returns table(reaction_count bigint, comment_count bigint, share_count bigint)
language sql
stable
security definer
set search_path = pg_catalog, public, private, auth, pg_temp
as $function$
  with visible_contents as materialized (
    select c.id
    from public.profiles p
    join public.resa_contents c on c.author_id = p.id
    where p.id = p_user_id
      and auth.uid() is not null
      and (
        p.id = auth.uid()
        or private.resa_profile_visibility_allowed(
          auth.uid(),
          p.id,
          coalesce(p.privacy->>'profile_visibility', 'friends')
        )
      )
      and c.moderation_status = 'active'
      and c.type <> 'story'
      and private.resa_can_view_content(c.author_id, c.visibility, c.community_id, c.organization_id)
      and not private.resa_is_blocked_by_or_blocking(c.author_id)
  )
  select
    (select count(*) from public.resa_reactions r where r.content_id in (select id from visible_contents))::bigint,
    (select count(*) from public.resa_comments cm where cm.content_id in (select id from visible_contents) and cm.status = 'active')::bigint,
    (select count(*) from public.resa_shares s where s.content_id in (select id from visible_contents))::bigint;
$function$;

revoke all on function private.resa_profile_engagement_stats_internal(uuid) from public, anon;
grant execute on function private.resa_profile_engagement_stats_internal(uuid) to authenticated;

create or replace function public.resa_profile_engagement_stats(p_user_id uuid)
returns table(reaction_count bigint, comment_count bigint, share_count bigint)
language sql
stable
security invoker
set search_path = pg_catalog, public, private, pg_temp
as $function$
  select * from private.resa_profile_engagement_stats_internal(p_user_id);
$function$;

revoke all on function public.resa_profile_engagement_stats(uuid) from public, anon;
grant execute on function public.resa_profile_engagement_stats(uuid) to authenticated;

commit;

);

drop policy if exists resa_profile_covers_visible_read on storage.objects;
create policy resa_profile_covers_visible_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'resa-profile-covers'
  and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    then private.resa_can_view_profile_cover(((storage.foldername(name))[1])::uuid)
    else false
  end
);

drop policy if exists resa_profile_covers_owner_delete on storage.objects;
create policy resa_profile_covers_owner_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'resa-profile-covers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.cover_path = name
  )
);

create or replace function private.resa_profile_cover_path_internal(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, private, pg_temp
as $function$
  select case
    when p.id = auth.uid()
      or private.resa_profile_visibility_allowed(
        auth.uid(),
        p.id,
        coalesce(p.privacy->>'profile_visibility', 'friends')
      )
    then p.cover_path
    else null
  end
  from public.profiles p
  where p.id = p_user_id
    and auth.uid() is not null;
$function$;

revoke all on function private.resa_profile_cover_path_internal(uuid) from public, anon;
grant execute on function private.resa_profile_cover_path_internal(uuid) to authenticated;

create or replace function public.resa_profile_cover_path(p_user_id uuid)
returns text
language sql
stable
security invoker
set search_path = pg_catalog, public, private, pg_temp
as $function$
  select private.resa_profile_cover_path_internal(p_user_id);
$function$;

revoke all on function public.resa_profile_cover_path(uuid) from public, anon;
grant execute on function public.resa_profile_cover_path(uuid) to authenticated;


create or replace function private.resa_profile_engagement_stats_internal(p_user_id uuid)
returns table(reaction_count bigint, comment_count bigint, share_count bigint)
language sql
stable
security definer
set search_path = pg_catalog, public, private, auth, pg_temp
as $function$
  with visible_contents as materialized (
    select c.id
    from public.profiles p
    join public.resa_contents c on c.author_id = p.id
    where p.id = p_user_id
      and auth.uid() is not null
      and (
        p.id = auth.uid()
        or private.resa_profile_visibility_allowed(
          auth.uid(),
          p.id,
          coalesce(p.privacy->>'profile_visibility', 'friends')
        )
      )
      and c.moderation_status = 'active'
      and c.type <> 'story'
      and private.resa_can_view_content(c.author_id, c.visibility, c.community_id, c.organization_id)
      and not private.resa_is_blocked_by_or_blocking(c.author_id)
  )
  select
    (select count(*) from public.resa_reactions r where r.content_id in (select id from visible_contents))::bigint,
    (select count(*) from public.resa_comments cm where cm.content_id in (select id from visible_contents) and cm.status = 'active')::bigint,
    (select count(*) from public.resa_shares s where s.content_id in (select id from visible_contents))::bigint;
$function$;

revoke all on function private.resa_profile_engagement_stats_internal(uuid) from public, anon;
grant execute on function private.resa_profile_engagement_stats_internal(uuid) to authenticated;

create or replace function public.resa_profile_engagement_stats(p_user_id uuid)
returns table(reaction_count bigint, comment_count bigint, share_count bigint)
language sql
stable
security invoker
set search_path = pg_catalog, public, private, pg_temp
as $function$
  select * from private.resa_profile_engagement_stats_internal(p_user_id);
$function$;

revoke all on function public.resa_profile_engagement_stats(uuid) from public, anon;
grant execute on function public.resa_profile_engagement_stats(uuid) to authenticated;

commit;
