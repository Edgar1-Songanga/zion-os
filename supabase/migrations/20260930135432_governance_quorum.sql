
alter table public.governance_councils add column if not exists quorum_type text not null default 'MAJORITY_PRESENT';
alter table public.governance_councils add column if not exists quorum_value integer not null default 50;
