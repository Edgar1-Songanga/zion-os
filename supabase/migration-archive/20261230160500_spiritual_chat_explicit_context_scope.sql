alter table public.spiritual_chat_conversations
  add column if not exists context_scope text not null default 'legacy_unclassified';

alter table public.spiritual_chat_conversations
  drop constraint if exists spiritual_chat_conversations_context_scope_check;

alter table public.spiritual_chat_conversations
  add constraint spiritual_chat_conversations_context_scope_check
  check (context_scope in ('legacy_unclassified', 'personal', 'organization'));

create index if not exists spiritual_chat_conversations_user_context_scope_idx
  on public.spiritual_chat_conversations(user_id, context_scope, organization_id, updated_at desc);

comment on column public.spiritual_chat_conversations.context_scope is
  'Explicit scope marker. Pre-migration threads remain legacy_unclassified and are hidden from personal and organization history until safely classified.';
