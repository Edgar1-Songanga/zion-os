begin;

alter table public.spiritual_chat_conversations
  add column if not exists organization_id uuid null
  references public.organizations(id) on delete cascade;

create index if not exists spiritual_chat_conversations_user_scope_updated_idx
  on public.spiritual_chat_conversations(user_id, organization_id, updated_at desc);

comment on column public.spiritual_chat_conversations.organization_id is
  'NULL means private personal chat; non-NULL binds the conversation to one organization context.';

-- Personal conversations remain private to their owner. Organization-scoped
-- conversations additionally require current membership at read and write time.
drop policy if exists spiritual_chat_conversations_owner_insert on public.spiritual_chat_conversations;
create policy spiritual_chat_conversations_owner_insert
  on public.spiritual_chat_conversations
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (organization_id is null or private.is_org_member(organization_id))
  );

drop policy if exists spiritual_chat_conversations_owner_select on public.spiritual_chat_conversations;
create policy spiritual_chat_conversations_owner_select
  on public.spiritual_chat_conversations
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (organization_id is null or private.is_org_member(organization_id))
  );

drop policy if exists spiritual_chat_conversations_owner_update on public.spiritual_chat_conversations;
create policy spiritual_chat_conversations_owner_update
  on public.spiritual_chat_conversations
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and (organization_id is null or private.is_org_member(organization_id))
  )
  with check (
    user_id = (select auth.uid())
    and (organization_id is null or private.is_org_member(organization_id))
  );

commit;
