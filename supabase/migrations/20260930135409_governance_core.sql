
create table if not exists public.governance_councils (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 unit_id uuid references public.organization_units(id) on delete set null,
 name text not null,
 description text,
 is_active boolean not null default true,
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table if not exists public.governance_council_members (
 id uuid primary key default gen_random_uuid(),
 council_id uuid not null references public.governance_councils(id) on delete cascade,
 membership_id uuid not null references public.organization_memberships(id) on delete cascade,
 member_role text not null default 'MEMBER',
 is_voting_member boolean not null default true,
 status text not null default 'ACTIVE',
 created_at timestamptz not null default now(),
 unique(council_id,membership_id)
);

create table if not exists public.governance_meetings (
 id uuid primary key default gen_random_uuid(),
 council_id uuid not null references public.governance_councils(id) on delete cascade,
 title text not null,
 description text,
 scheduled_at timestamptz not null,
 started_at timestamptz,
 ended_at timestamptz,
 status text not null default 'SCHEDULED',
 visibility text not null default 'PRIVATE',
 host_user_id uuid references auth.users(id) on delete set null,
 recording_url text,
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table if not exists public.governance_agenda_items (
 id uuid primary key default gen_random_uuid(),
 meeting_id uuid not null references public.governance_meetings(id) on delete cascade,
 position integer not null,
 title text not null,
 description text,
 item_type text not null default 'DISCUSSION',
 created_at timestamptz not null default now(),
 unique(meeting_id,position)
);

create table if not exists public.governance_motions (
 id uuid primary key default gen_random_uuid(),
 meeting_id uuid not null references public.governance_meetings(id) on delete cascade,
 agenda_item_id uuid references public.governance_agenda_items(id) on delete set null,
 proposed_by_membership_id uuid references public.organization_memberships(id) on delete set null,
 title text not null,
 body text not null,
 status text not null default 'OPEN',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table if not exists public.governance_votes (
 id uuid primary key default gen_random_uuid(),
 motion_id uuid not null references public.governance_motions(id) on delete cascade,
 council_member_id uuid not null references public.governance_council_members(id) on delete cascade,
 choice text not null,
 cast_at timestamptz not null default now(),
 unique(motion_id,council_member_id)
);

create table if not exists public.governance_decisions (
 id uuid primary key default gen_random_uuid(),
 motion_id uuid not null unique references public.governance_motions(id) on delete cascade,
 outcome text not null,
 yes_count integer not null default 0,
 no_count integer not null default 0,
 abstain_count integer not null default 0,
 quorum_met boolean not null default false,
 decided_at timestamptz not null default now(),
 decided_by uuid references auth.users(id) on delete set null
);

create table if not exists public.governance_minutes (
 id uuid primary key default gen_random_uuid(),
 meeting_id uuid not null unique references public.governance_meetings(id) on delete cascade,
 status text not null default 'DRAFT',
 content text,
 approved_at timestamptz,
 approved_by uuid references auth.users(id) on delete set null,
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create index if not exists idx_gov_councils_org on public.governance_councils(organization_id);
create index if not exists idx_gov_council_members_council on public.governance_council_members(council_id);
create index if not exists idx_gov_council_members_membership on public.governance_council_members(membership_id);
create index if not exists idx_gov_meetings_council_time on public.governance_meetings(council_id,scheduled_at);
create index if not exists idx_gov_agenda_meeting on public.governance_agenda_items(meeting_id,position);
create index if not exists idx_gov_motions_meeting on public.governance_motions(meeting_id);
create index if not exists idx_gov_votes_motion on public.governance_votes(motion_id);
create index if not exists idx_gov_decisions_motion on public.governance_decisions(motion_id);
create index if not exists idx_gov_minutes_meeting on public.governance_minutes(meeting_id);

alter table public.governance_councils enable row level security;
alter table public.governance_council_members enable row level security;
alter table public.governance_meetings enable row level security;
alter table public.governance_agenda_items enable row level security;
alter table public.governance_motions enable row level security;
alter table public.governance_votes enable row level security;
alter table public.governance_decisions enable row level security;
alter table public.governance_minutes enable row level security;

create policy "gov_councils_select_member" on public.governance_councils for select to authenticated using (private.is_org_member(organization_id));
create policy "gov_councils_insert_admin" on public.governance_councils for insert to authenticated with check (private.has_org_permission(organization_id,'meeting.create'));
create policy "gov_councils_update_admin" on public.governance_councils for update to authenticated using (private.has_org_permission(organization_id,'meeting.manage')) with check (private.has_org_permission(organization_id,'meeting.manage'));

create policy "gov_council_members_select" on public.governance_council_members for select to authenticated using (
 exists(select 1 from public.governance_councils c where c.id=council_id and private.is_org_member(c.organization_id))
);
create policy "gov_council_members_manage" on public.governance_council_members for all to authenticated using (
 exists(select 1 from public.governance_councils c where c.id=council_id and private.has_org_permission(c.organization_id,'membership.manage'))
) with check (
 exists(select 1 from public.governance_councils c where c.id=council_id and private.has_org_permission(c.organization_id,'membership.manage'))
);

create policy "gov_meetings_select_member" on public.governance_meetings for select to authenticated using (
 exists(select 1 from public.governance_councils c where c.id=council_id and private.is_org_member(c.organization_id))
);
create policy "gov_meetings_manage" on public.governance_meetings for all to authenticated using (
 exists(select 1 from public.governance_councils c where c.id=council_id and private.has_org_permission(c.organization_id,'meeting.manage'))
) with check (
 exists(select 1 from public.governance_councils c where c.id=council_id and private.has_org_permission(c.organization_id,'meeting.manage'))
);

create policy "gov_agenda_select" on public.governance_agenda_items for select to authenticated using (
 exists(select 1 from public.governance_meetings m join public.governance_councils c on c.id=m.council_id where m.id=meeting_id and private.is_org_member(c.organization_id))
);
create policy "gov_agenda_manage" on public.governance_agenda_items for all to authenticated using (
 exists(select 1 from public.governance_meetings m join public.governance_councils c on c.id=m.council_id where m.id=meeting_id and private.has_org_permission(c.organization_id,'meeting.manage'))
) with check (
 exists(select 1 from public.governance_meetings m join public.governance_councils c on c.id=m.council_id where m.id=meeting_id and private.has_org_permission(c.organization_id,'meeting.manage'))
);

create policy "gov_motions_select" on public.governance_motions for select to authenticated using (
 exists(select 1 from public.governance_meetings m join public.governance_councils c on c.id=m.council_id where m.id=meeting_id and private.is_org_member(c.organization_id))
);
create policy "gov_motions_manage" on public.governance_motions for all to authenticated using (
 exists(select 1 from public.governance_meetings m join public.governance_councils c on c.id=m.council_id where m.id=meeting_id and private.has_org_permission(c.organization_id,'meeting.manage'))
) with check (
 exists(select 1 from public.governance_meetings m join public.governance_councils c on c.id=m.council_id where m.id=meeting_id and private.has_org_permission(c.organization_id,'meeting.manage'))
);

create policy "gov_votes_select_member" on public.governance_votes for select to authenticated using (
 exists(select 1 from public.governance_council_members cm join public.governance_councils c on c.id=cm.council_id join public.organization_memberships om on om.id=cm.membership_id where cm.id=council_member_id and private.is_org_member(c.organization_id))
);
create policy "gov_votes_insert" on public.governance_votes for insert to authenticated with check (
 exists(select 1 from public.governance_council_members cm join public.governance_councils c on c.id=cm.council_id join public.organization_memberships om on om.id=cm.membership_id where cm.id=council_member_id and om.user_id=auth.uid() and cm.is_voting_member and private.is_org_member(c.organization_id))
);
create policy "gov_votes_manage" on public.governance_votes for update to authenticated using (
 exists(select 1 from public.governance_council_members cm join public.governance_councils c on c.id=cm.council_id where cm.id=council_member_id and private.has_org_permission(c.organization_id,'vote.manage'))
) with check (
 exists(select 1 from public.governance_council_members cm join public.governance_councils c on c.id=cm.council_id where cm.id=council_member_id and private.has_org_permission(c.organization_id,'vote.manage'))
);

create policy "gov_decisions_select" on public.governance_decisions for select to authenticated using (
 exists(select 1 from public.governance_motions mo join public.governance_meetings m on m.id=mo.meeting_id join public.governance_councils c on c.id=m.council_id where mo.id=motion_id and private.is_org_member(c.organization_id))
);
create policy "gov_decisions_manage" on public.governance_decisions for all to authenticated using (
 exists(select 1 from public.governance_motions mo join public.governance_meetings m on m.id=mo.meeting_id join public.governance_councils c on c.id=m.council_id where mo.id=motion_id and private.has_org_permission(c.organization_id,'vote.manage'))
) with check (
 exists(select 1 from public.governance_motions mo join public.governance_meetings m on m.id=mo.meeting_id join public.governance_councils c on c.id=m.council_id where mo.id=motion_id and private.has_org_permission(c.organization_id,'vote.manage'))
);

create policy "gov_minutes_select" on public.governance_minutes for select to authenticated using (
 exists(select 1 from public.governance_meetings m join public.governance_councils c on c.id=m.council_id where m.id=meeting_id and private.is_org_member(c.organization_id))
);
create policy "gov_minutes_manage" on public.governance_minutes for all to authenticated using (
 exists(select 1 from public.governance_meetings m join public.governance_councils c on c.id=m.council_id where m.id=meeting_id and private.has_org_permission(c.organization_id,'meeting.manage'))
) with check (
 exists(select 1 from public.governance_meetings m join public.governance_councils c on c.id=m.council_id where m.id=meeting_id and private.has_org_permission(c.organization_id,'meeting.manage'))
);
