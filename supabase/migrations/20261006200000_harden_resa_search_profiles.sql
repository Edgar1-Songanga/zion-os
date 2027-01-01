-- HISTORICAL MIGRATION NEUTRALIZED AFTER LIVE-SECURITY RECONCILIATION
-- Original SQL preserved at supabase/migration-archive/20261006200000_harden_resa_search_profiles.sql.
-- The installed RPC is stricter: it enforces bounded non-empty queries, per-profile visibility, mute filtering, and public-only email search. The archived version would widen profile discovery and bypass mute/visibility checks.
-- Current production definitions are intentionally retained; this migration must not downgrade them.
select 1;
