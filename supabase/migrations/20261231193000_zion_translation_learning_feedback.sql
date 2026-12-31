create extension if not exists pgcrypto;

-- Community-sourced translation corrections. Suggestions are never published
-- automatically: trusted reviewers must approve them before they can become
-- part of the shared translation memory or official catalogues.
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
    (status in ('pending','in_review') and reviewed_at is null)
    or (status in ('approved','rejected') and reviewed_at is not null)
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
