insert into public.permissions(key,name,description)
values ('resa.moderate','Moderate RESA','Review and action RESA moderation reports')
on conflict (key) do nothing;

insert into public.role_permissions(role_id,permission_id)
select r.id,p.id
from public.roles r cross join public.permissions p
where r.name in ('Organization Administrator','Organization Leader','Pastor')
  and p.key='resa.moderate'
on conflict do nothing;

alter table public.resa_moderation_reports
  add column if not exists organization_id uuid references public.organizations(id) on delete set null;

create index if not exists resa_reports_org_queue_idx
  on public.resa_moderation_reports(organization_id,status,created_at asc);

drop policy if exists resa_reports_moderator_read on public.resa_moderation_reports;
create policy resa_reports_moderator_read on public.resa_moderation_reports
for select to authenticated
using (
  organization_id is not null
  and private.has_org_permission(organization_id,'resa.moderate')
);

drop policy if exists resa_reports_moderator_update on public.resa_moderation_reports;
create policy resa_reports_moderator_update on public.resa_moderation_reports
for update to authenticated
using (
  organization_id is not null
  and private.has_org_permission(organization_id,'resa.moderate')
)
with check (
  organization_id is not null
  and private.has_org_permission(organization_id,'resa.moderate')
);