alter function private.finance_journal_entry_balanced(uuid) set search_path = public, private;
revoke all on function public.validate_finance_journal_entry() from anon, authenticated;
grant execute on function public.validate_finance_journal_entry() to postgres;