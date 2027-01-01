-- resa_search_profiles matched the search text against auth.users.email for every
-- non-private profile, while only returning the email column for public profiles.
-- That let any signed-in user discover which people own a given email address by
-- searching prefixes and watching which profiles appear (an enumeration oracle).
--
-- Fix: the email is only searchable when it would also be returned (public visibility),
-- the search text is matched literally (LIKE wildcards escaped), and the ordering no longer
-- falls back to the email.

create or replace function public.resa_search_profiles(p_query text, p_limit integer default 20)
returns table(id uuid, display_name text, first_name text, last_name text, avatar_url text, email text)
language sql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $function$
  select
    p.id,
    p.display_name,
    case when coalesce(p.privacy->>'profile_visibility','community') <> 'private' then p.first_name end,
    case when coalesce(p.privacy->>'profile_visibility','community') <> 'private' then p.last_name end,
    case when coalesce(p.privacy->>'profile_visibility','community') <> 'private' then p.avatar_url end,
    case when coalesce(p.privacy->>'profile_visibility','community') = 'public' then u.email end
  from public.profiles p
  join auth.users u on u.id = p.id
  where auth.uid() is not null
    and coalesce(p.privacy->>'profile_visibility','community') <> 'private'
    and (
      p_query is null
      or btrim(p_query) = ''
      or p.display_name ilike '%' || replace(replace(replace(btrim(p_query),'\','\\'),'%','\%'),'_','\_') || '%'
      or p.first_name ilike '%' || replace(replace(replace(btrim(p_query),'\','\\'),'%','\%'),'_','\_') || '%'
      or p.last_name ilike '%' || replace(replace(replace(btrim(p_query),'\','\\'),'%','\%'),'_','\_') || '%'
      or (
        coalesce(p.privacy->>'profile_visibility','community') = 'public'
        and u.email ilike '%' || replace(replace(replace(btrim(p_query),'\','\\'),'%','\%'),'_','\_') || '%'
      )
      or p.id::text = btrim(p_query)
    )
  order by coalesce(p.display_name, p.first_name, p.id::text), p.id
  limit greatest(1, least(coalesce(p_limit,20),100));
$function$;

revoke all on function public.resa_search_profiles(text, integer) from public, anon;
grant execute on function public.resa_search_profiles(text, integer) to authenticated, service_role;
