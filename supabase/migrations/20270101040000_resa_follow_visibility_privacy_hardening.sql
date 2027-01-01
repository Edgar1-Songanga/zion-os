-- Restrict RESA follow-edge visibility using canonical profile visibility.
-- Participants retain access to their own follow edges unless a block exists;
-- third-party edges require both endpoint profiles to be visible to the viewer.
create schema if not exists private;

create or replace function private.resa_can_read_follow_edge(
  p_follower_id uuid,
  p_followed_id uuid,
  p_viewer_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select
    p_viewer_id is not null
    and p_viewer_id = auth.uid()
    and (
      (
        (p_follower_id = p_viewer_id or p_followed_id = p_viewer_id)
        and not exists (
          select 1
          from public.resa_user_blocks b
          where (
            b.blocker_id = p_viewer_id
            and b.blocked_id = case
              when p_follower_id = p_viewer_id then p_followed_id
              else p_follower_id
            end
          )
          or (
            b.blocked_id = p_viewer_id
            and b.blocker_id = case
              when p_follower_id = p_viewer_id then p_followed_id
              else p_follower_id
            end
          )
        )
      )
      or (
        private.resa_profile_visibility_allowed(
          p_viewer_id,
          p_follower_id,
          coalesce(
            (select p.privacy->>'profile_visibility'
             from public.profiles p where p.id = p_follower_id),
            'friends'
          )
        )
        and private.resa_profile_visibility_allowed(
          p_viewer_id,
          p_followed_id,
          coalesce(
            (select p.privacy->>'profile_visibility'
             from public.profiles p where p.id = p_followed_id),
            'friends'
          )
        )
      )
    );
$function$;

grant usage on schema private to authenticated;
grant usage on schema auth to authenticated;

revoke all on function private.resa_can_read_follow_edge(uuid, uuid, uuid) from public;
revoke all on function private.resa_can_read_follow_edge(uuid, uuid, uuid) from anon;
grant execute on function private.resa_can_read_follow_edge(uuid, uuid, uuid) to authenticated;

drop policy if exists resa_follows_authenticated_read on public.resa_follows;
drop policy if exists resa_follows_owner_read on public.resa_follows;
drop policy if exists resa_follows_visibility_read on public.resa_follows;

create policy resa_follows_visibility_read
on public.resa_follows
for select
to authenticated
using (
  private.resa_can_read_follow_edge(follower_id, followed_id, (select auth.uid()))
);
