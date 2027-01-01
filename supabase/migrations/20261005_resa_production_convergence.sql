-- HISTORICAL MIGRATION NEUTRALIZED AFTER LIVE-SCHEMA RECONCILIATION
-- Original SQL preserved at supabase/migration-archive/20261005_resa_production_convergence.sql.
-- Production already has the conversation, profile, notification and realtime objects, but current conversation-member policies and profile-search RPC are stricter. Replaying this snapshot would weaken conversation membership and profile privacy.
-- The production objects are already present with current authoritative definitions.
-- This version is intentionally a no-op so Frame can record the reconciled version
-- without reintroducing obsolete policies/functions or colliding with existing policies.
select 1;
