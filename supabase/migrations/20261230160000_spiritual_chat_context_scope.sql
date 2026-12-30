alter table public.spiritual_chat_conversations
  add column if not exists organization_id uuid null
  references public.organizations(id) on delete cascade;

create index if not exists spiritual_chat_conversations_user_scope_updated_idx
  on public.spiritual_chat_conversations(user_id, organization_id, updated_at desc);

comment on column public.spiritual_chat_conversations.organization_id is
  'NULL means private personal chat; non-NULL binds the conversation to one organization context.';
