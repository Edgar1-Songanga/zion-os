drop policy if exists resa_call_participants_select on public.resa_call_participants;
create policy resa_call_participants_select on public.resa_call_participants for select to authenticated using (
  exists (select 1 from public.resa_calls c join public.resa_conversation_members m on m.conversation_id=c.conversation_id where c.id=resa_call_participants.call_id and m.user_id=auth.uid())
);