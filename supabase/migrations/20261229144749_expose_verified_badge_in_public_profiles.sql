drop function if exists public.resa_profiles_for_ids(uuid[]);

create function public.resa_profiles_for_ids(p_user_ids uuid[])
returns table(
  id uuid,
  display_name text,
  first_name text,
  last_name text,
  avatar_url text,
  email text,
  verification_status text,
  is_founder boolean
)
language sql
security definer
set search_path to 'pg_catalog', 'pg_temp'
as $function$
  select
    p.id,
    p.display_name,
    case when private.resa_profile_visibility_allowed(auth.uid(), p.id, coalesce(p.privacy->>'profile_visibility','friends')) then p.first_name end,
    case when private.resa_profile_visibility_allowed(auth.uid(), p.id, coalesce(p.privacy->>'profile_visibility','friends')) then p.last_name end,
    case when private.resa_profile_visibility_allowed(auth.uid(), p.id, coalesce(p.privacy->>'profile_visibility','friends')) then p.avatar_url end,
    case when coalesce(p.privacy->>'profile_visibility','friends')='public' then u.email end,
    coalesce(s.verification_status, 'not_verified'),
    coalesce(s.is_founder, false)
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.account_identity_status s on s.user_id = p.id
  where auth.uid() is not null
    and cardinality(coalesce(p_user_ids, array[]::uuid[])) between 1 and 200
    and private.resa_profile_visibility_allowed(auth.uid(), p.id, coalesce(p.privacy->>'profile_visibility','friends'))
    and p.id = any(coalesce(p_user_ids, array[]::uuid[]))
  order by coalesce(p.display_name, p.first_name, u.email), p.id
  limit 200;
$function$;

grant execute on function public.resa_profiles_for_ids(uuid[]) to authenticated;