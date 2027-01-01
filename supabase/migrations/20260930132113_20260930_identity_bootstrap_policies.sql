-- Allow a newly-created organization owner to bootstrap their own membership.
create policy "memberships_insert_owner_bootstrap"
on public.organization_memberships
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.organizations o
    where o.id = organization_id
      and o.created_by = (select auth.uid())
  )
);

-- Critical audit events are written by the authenticated actor through the RLS boundary.
create policy "audit_insert_actor"
on public.audit_logs
for insert
to authenticated
with check (
  actor_user_id = (select auth.uid())
  and (
    organization_id is null
    or private.is_org_member(organization_id)
  )
);