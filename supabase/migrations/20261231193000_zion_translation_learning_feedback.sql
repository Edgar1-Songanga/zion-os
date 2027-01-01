create extension if not exists pgcrypto;

-- Community-sourced translation corrections. Suggestions are never published
-- automatically: trusted reviewers must approve them before they can become
-- part of the shared translation memory or official catalogues.
grant usage on schema auth, private to authenticated;
grant execute on function private.is_verified_zion_global_admin() to authenticated;

create table if not exists public.zion_translation_suggestions (
  id uuid primary key default gen_random_uuid(),
  source_locale text not null check (source_locale in (
    'pt-AO','pt-PT','en','fr','es','de','it','zh','ar','sw','af',
    'osh','umb','kmb','kg','cjk','nyk','lue','mck','kj','ln','am',
    'yo','ha','zu','xh','pov','rw','fuf','mnk'
  )),
  target_locale text not null check (target_locale in (
    'pt-AO','pt-PT','en','fr','es','de','it','zh','ar','sw','af',
    'osh','umb','kmb','kg','cjk','nyk','lue','mck','kj','ln','am',
    'yo','ha','zu','xh','pov','rw','fuf','mnk'
  )),
  source_text text not null check (length(trim(source_text)) between 1 and 4000),
  current_translation text check (
    current_translation is null or length(current_translation) <= 4000
  ),
  suggested_translation text not null check (
    length(trim(suggested_translation)) between 1 and 4000
  ),
  content_type text not null default 'ui' check (content_type in (
    'ui','navigation','notification','spiritual','resa','governance',
    'marketplace','profile','system','dynamic'
  )),
  dialect_or_region text check (
    dialect_or_region is null or length(dialect_or_region) <= 120
  ),
  contributor_note text check (
    contributor_note is null or length(contributor_note) <= 1200
  ),
  status text not null default 'pending' check (
    status in ('pending','in_review','approved','rejected')
  ),
  review_note text check (review_note is null or length(review_note) <= 1200),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (source_locale <> target_locale),
  check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (status = 'in_review' and reviewed_by is not null and reviewed_at is null)
    or (status in ('approved','rejected') and reviewed_by is not null and reviewed_at is not null)
  )
);

create index if not exists zion_translation_suggestions_queue_idx
  on public.zion_translation_suggestions(target_locale, status, created_at);

create index if not exists zion_translation_suggestions_contributor_idx
  on public.zion_translation_suggestions(created_by, created_at desc);

alter table public.zion_translation_suggestions enable row level security;

drop policy if exists zion_translation_suggestions_submit on public.zion_translation_suggestions;
create policy zion_translation_suggestions_submit
on public.zion_translation_suggestions
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
);

drop policy if exists zion_translation_suggestions_read_own on public.zion_translation_suggestions;
create policy zion_translation_suggestions_read_own
on public.zion_translation_suggestions
for select to authenticated
using (created_by = (select auth.uid()));

drop policy if exists zion_translation_suggestions_reviewer_read on public.zion_translation_suggestions;
create policy zion_translation_suggestions_reviewer_read
on public.zion_translation_suggestions
for select to authenticated
using (private.is_verified_zion_global_admin());

drop policy if exists zion_translation_suggestions_reviewer_update on public.zion_translation_suggestions;
create policy zion_translation_suggestions_reviewer_update
on public.zion_translation_suggestions
for update to authenticated
using (
  private.is_verified_zion_global_admin()
  and created_by <> (select auth.uid())
)
with check (
  private.is_verified_zion_global_admin()
  and created_by <> (select auth.uid())
  and reviewed_by = (select auth.uid())
  and status in ('in_review','approved','rejected')
);

revoke all on public.zion_translation_suggestions from anon;
revoke delete on public.zion_translation_suggestions from authenticated;
grant select, insert, update on public.zion_translation_suggestions to authenticated;

create or replace function private.guard_zion_translation_suggestion_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, auth, private
as $function$
begin
  if tg_op = 'INSERT' then
    if new.created_by is distinct from auth.uid()
       or new.status <> 'pending'
       or new.reviewed_by is not null
       or new.reviewed_at is not null then
      raise exception 'Translation suggestions must be submitted as pending by their contributor'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id
     or new.source_locale is distinct from old.source_locale
     or new.target_locale is distinct from old.target_locale
     or new.source_text is distinct from old.source_text
     or new.current_translation is distinct from old.current_translation
     or new.suggested_translation is distinct from old.suggested_translation
     or new.content_type is distinct from old.content_type
     or new.dialect_or_region is distinct from old.dialect_or_region
     or new.contributor_note is distinct from old.contributor_note
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'Submitted translation content is immutable during review'
      using errcode = '42501';
  end if;

  if not private.is_verified_zion_global_admin()
     or auth.uid() is null
     or auth.uid() = old.created_by then
    raise exception 'A different verified global reviewer is required'
      using errcode = '42501';
  end if;

  if old.status = 'pending'
     and new.status = 'in_review'
     and new.reviewed_by = auth.uid()
     and new.reviewed_at is null then
    return new;
  end if;

  if old.status = 'in_review'
     and old.reviewed_by = auth.uid()
     and new.reviewed_by = old.reviewed_by
     and new.status in ('approved','rejected') then
    new.reviewed_at := now();
    return new;
  end if;

  raise exception 'Invalid translation review state transition'
    using errcode = '42501';
end;
$function$;

revoke all on function private.guard_zion_translation_suggestion_review() from public, anon, authenticated;
drop trigger if exists trg_zion_translation_suggestions_review_guard
on public.zion_translation_suggestions;
create trigger trg_zion_translation_suggestions_review_guard
before insert or update on public.zion_translation_suggestions
for each row execute function private.guard_zion_translation_suggestion_review();

create or replace function private.audit_zion_translation_suggestion_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
begin
  if new.status is distinct from old.status then
    insert into public.audit_logs(
      organization_id, actor_user_id, action, resource_type, resource_id, metadata
    ) values (
      null, auth.uid(),
      case when new.status = 'in_review'
        then 'translation.suggestion.review_started'
        else 'translation.suggestion.review_completed'
      end,
      'translation_suggestion', new.id,
      jsonb_build_object(
        'source_locale', new.source_locale,
        'target_locale', new.target_locale,
        'status', new.status,
        'review_note', new.review_note
      )
    );
  end if;
  return new;
end;
$function$;

revoke all on function private.audit_zion_translation_suggestion_review() from public, anon, authenticated;
drop trigger if exists trg_zion_translation_suggestions_review_audit
on public.zion_translation_suggestions;
create trigger trg_zion_translation_suggestions_review_audit
after update on public.zion_translation_suggestions
for each row execute function private.audit_zion_translation_suggestion_review();

create or replace function private.set_zion_translation_suggestion_updated_at()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_zion_translation_suggestions_updated_at
on public.zion_translation_suggestions;
create trigger trg_zion_translation_suggestions_updated_at
before update on public.zion_translation_suggestions
for each row execute function private.set_zion_translation_suggestion_updated_at();

comment on table public.zion_translation_suggestions is
'Community translation proposals. Pending proposals are private to their contributor; only a trusted server-side reviewer may approve or reject them. Approval must never be automatic.';
comment on column public.zion_translation_suggestions.dialect_or_region is
'Optional dialect or regional variant supplied by the contributor, especially important for Angolan national languages.';
comment on column public.zion_translation_suggestions.reviewed_by is
'Reviewer identity. Set only by a trusted server-side review workflow; never by a client.';
