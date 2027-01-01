revoke execute on function public.resa_ensure_profile() from public, anon, authenticated;
revoke execute on function public.resa_message_core_notification() from public, anon, authenticated;

revoke execute on function public.resa_search_profiles(text, integer) from anon, public;
grant execute on function public.resa_search_profiles(text, integer) to authenticated;