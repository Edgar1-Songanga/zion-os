begin;

alter table public.profiles
  add column if not exists cover_url text;

create or replace function public.resa_profile_cover_url(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, private, pg_temp
as $function$
  select case
    when auth.uid() = p.id
      or private.resa_profile_visibility_allowed(
        auth.uid(),
        p.id,
        coalesce(p.privacy->>'profile_visibility', 'friends')
      )
    then p.cover_url
    else null
  end
  from public.profiles p
  where p.id = p_user_id
    and auth.uid() is not null;
$function$;

revoke all on function public.resa_profile_cover_url(uuid) from public, anon;
grant execute on function public.resa_profile_cover_url(uuid) to authenticated;

commit;
