revoke all privileges on table public.resa_conversations from anon;
revoke all privileges on table public.resa_conversation_members from anon;
revoke truncate, references, trigger
  on table public.resa_conversations, public.resa_conversation_members
  from authenticated;