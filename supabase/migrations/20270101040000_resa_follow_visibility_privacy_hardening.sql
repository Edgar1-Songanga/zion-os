-- Restrict RESA follow-graph row visibility to the participants or viewers
-- who are allowed to see both endpoint profiles.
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
set search_path = pg_catalog, public, private
as $$
  select
    p_viewer_id is not null
    and p_viewer_id = auth.uid()
    and (
      p_follower_id = p_viewer_id
      or p_followed_id = p_viewer_id
      or (
        exists (
          select 1
          from public.profiles follower_profile
          where follower_profile.id = p_follower_id
            and (
              coalesce(follower_profile.privacy->>'profile_visibility', 'friends') = 'public'
              or (
                coalesce(follower_profile.privacy->>'profile_visibility', 'friends') = 'friends'
                and exists (
                  select 1 from public.resa_follows viewer_to_follower
                  where viewer_to_follower.follower_id = p_viewer_id
                    and viewer_to_follower.followed_id = p_follower_id
                )
                and exists (
                  select 1 from public.resa_follows follower_to_viewer
                  where follower_to_viewer.follower_id = p_follower_id
                    and follower_to_viewer.followed_id = p_viewer_id
                )
              )
            )
        )
        and exists (
          select 1
          from public.profiles followed_profile
          where followed_profile.id = p_followed_id
            and (
              coalesce(followed_profile.privacy->>'profile_visibility', 'friends') = 'public'
              or (
                coalesce(followed_profile.privacy->>'profile_visibility', 'friends') = 'friends'
                and exists (
                  select 1 from public.resa_follows viewer_to_followed
                  where viewer_to_followed.follower_id = p_viewer_id
                    and viewer_to_followed.followed_id = p_followed_id
                )
                and exists (
                  select 1 from public.resa_follows followed_to_viewer
                  where followed_to_viewer.follower_id = p_followed_id
                    and followed_to_viewer.followed_id = p_viewer_id
                )
              )
            )
        )
      )
    );
$$;

grant usage on schema private to authenticated;\ngrant usage on schema auth to authenticated;\n\nrevoke all on function private.resa_can_read_follow_edge(uuid, uuid, uuid) from public;
revoke all on function private.resa_can_read_follow_edge(uuid, uuid, uuid) from anon;
grant execute on function private.resa_can_read_follow_edge(uuid, uuid, uuid) to authenticated;

drop policy if exists resa_follows_authenticated_read on public.resa_follows;
drop policy if exists resa_follows_owner_read on public.resa_follows;

create policy resa_follows_visibility_read
on public.resa_follows
for select
to authenticated
using (
  private.resa_can_read_follow_edge(follower_id, followed_id, (select auth.uid()))
);
