-- Restore the least-privilege contract for the RESA profile hydration RPC.
-- The function already enforces auth.uid() internally; public/anon execution is
-- nevertheless unnecessary and contradicts the profile privacy hardening.
revoke all on function public.resa_profiles_for_ids(uuid[]) from public, anon;
grant execute on function public.resa_profiles_for_ids(uuid[]) to authenticated, service_role;

do $$
begin
  if has_function_privilege('anon', 'public.resa_profiles_for_ids(uuid[])', 'EXECUTE') then
    raise exception 'RESA profile hydration RPC remains executable by anon';
  end if;
  if not has_function_privilege('authenticated', 'public.resa_profiles_for_ids(uuid[])', 'EXECUTE') then
    raise exception 'Authenticated RESA profile hydration access was not preserved';
  end if;
end;
$$;
