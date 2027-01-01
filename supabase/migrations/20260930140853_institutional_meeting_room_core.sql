
create table if not exists public.governance_meeting_rooms (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null unique references public.governance_meetings(id) on delete cascade,
  channel_name text not null unique,
  provider text not null default 'EXTERNAL',
  provider_room_id text,
  provider_room_url text,
  status text not null default 'READY',
  max_participants integer,
  recording_enabled boolean not null default false,
  recording_status text not null default 'DISABLED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint governance_meeting_rooms_status_chk check (status in ('READY','OPEN','CLOSED')),
  constraint governance_meeting_rooms_recording_status_chk check (recording_status in ('DISABLED','READY','RECORDING','PROCESSING','AVAILABLE','FAILED'))
);

create table if not exists public.governance_meeting_room_events (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.governance_meetings(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint governance_meeting_room_events_type_chk check (
    event_type in (
      'ROOM_OPENED','ROOM_CLOSED','JOINED','LEFT','MUTED','UNMUTED',
      'CAMERA_ON','CAMERA_OFF','HAND_RAISED','HAND_LOWERED',
      'SCREEN_SHARE_STARTED','SCREEN_SHARE_STOPPED','MODERATOR_ACTION'
    )
  )
);

create table if not exists public.governance_meeting_chat_messages (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.governance_meetings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint governance_meeting_chat_body_chk check (length(trim(body)) between 1 and 4000)
);

create index if not exists idx_gov_room_events_meeting_time on public.governance_meeting_room_events(meeting_id,created_at);
create index if not exists idx_gov_room_events_user on public.governance_meeting_room_events(user_id);
create index if not exists idx_gov_chat_meeting_time on public.governance_meeting_chat_messages(meeting_id,created_at);
create index if not exists idx_gov_chat_user on public.governance_meeting_chat_messages(user_id);

alter table public.governance_meeting_rooms enable row level security;
alter table public.governance_meeting_room_events enable row level security;
alter table public.governance_meeting_chat_messages enable row level security;

create policy "meeting_rooms_select_org_members"
on public.governance_meeting_rooms for select to authenticated
using (
  exists (
    select 1 from public.governance_meetings gm
    join public.governance_councils gc on gc.id=gm.council_id
    where gm.id=governance_meeting_rooms.meeting_id
      and private.is_org_member(gc.organization_id)
  )
);

create policy "meeting_rooms_manage"
on public.governance_meeting_rooms for all to authenticated
using (
  exists (
    select 1 from public.governance_meetings gm
    join public.governance_councils gc on gc.id=gm.council_id
    where gm.id=governance_meeting_rooms.meeting_id
      and private.has_org_permission(gc.organization_id,'meeting.manage')
  )
)
with check (
  exists (
    select 1 from public.governance_meetings gm
    join public.governance_councils gc on gc.id=gm.council_id
    where gm.id=governance_meeting_rooms.meeting_id
      and private.has_org_permission(gc.organization_id,'meeting.manage')
  )
);

create policy "meeting_room_events_select_participants"
on public.governance_meeting_room_events for select to authenticated
using (
  exists (
    select 1 from public.governance_meeting_participants p
    where p.meeting_id=governance_meeting_room_events.meeting_id
      and p.user_id=(select auth.uid())
      and p.status in ('INVITED','ACCEPTED','PRESENT','LEFT')
  )
);

create policy "meeting_room_events_insert_participants"
on public.governance_meeting_room_events for insert to authenticated
with check (
  user_id=(select auth.uid())
  and exists (
    select 1 from public.governance_meeting_participants p
    where p.meeting_id=governance_meeting_room_events.meeting_id
      and p.user_id=(select auth.uid())
      and p.status in ('ACCEPTED','PRESENT')
  )
);

create policy "meeting_chat_select_participants"
on public.governance_meeting_chat_messages for select to authenticated
using (
  exists (
    select 1 from public.governance_meeting_participants p
    where p.meeting_id=governance_meeting_chat_messages.meeting_id
      and p.user_id=(select auth.uid())
      and p.status in ('INVITED','ACCEPTED','PRESENT','LEFT')
  )
);

create policy "meeting_chat_insert_participants"
on public.governance_meeting_chat_messages for insert to authenticated
with check (
  user_id=(select auth.uid())
  and exists (
    select 1 from public.governance_meeting_participants p
    where p.meeting_id=governance_meeting_chat_messages.meeting_id
      and p.user_id=(select auth.uid())
      and p.status in ('ACCEPTED','PRESENT')
  )
);

create policy "meeting_chat_update_owner_or_moderator"
on public.governance_meeting_chat_messages for update to authenticated
using (
  user_id=(select auth.uid())
  or exists (
    select 1 from public.governance_meetings gm
    join public.governance_councils gc on gc.id=gm.council_id
    where gm.id=governance_meeting_chat_messages.meeting_id
      and private.has_org_permission(gc.organization_id,'meeting.moderate')
  )
)
with check (
  user_id=(select auth.uid())
  or exists (
    select 1 from public.governance_meetings gm
    join public.governance_councils gc on gc.id=gm.council_id
    where gm.id=governance_meeting_chat_messages.meeting_id
      and private.has_org_permission(gc.organization_id,'meeting.moderate')
  )
);

create policy "meeting_chat_delete_owner_or_moderator"
on public.governance_meeting_chat_messages for delete to authenticated
using (
  user_id=(select auth.uid())
  or exists (
    select 1 from public.governance_meetings gm
    join public.governance_councils gc on gc.id=gm.council_id
    where gm.id=governance_meeting_chat_messages.meeting_id
      and private.has_org_permission(gc.organization_id,'meeting.moderate')
  )
);

create trigger governance_meeting_rooms_updated_at
before update on public.governance_meeting_rooms
for each row execute function private.set_updated_at();
