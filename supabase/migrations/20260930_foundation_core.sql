-- HISTORICAL MIGRATION NEUTRALIZED AFTER LIVE-SCHEMA RECONCILIATION
-- Original SQL preserved at supabase/migration-archive/20260930_foundation_core.sql.
-- Foundation snapshot already exists in production; it includes policies already installed under later, authoritative definitions. Replaying it would collide with existing policy names.
-- The production objects are already present with current authoritative definitions.
-- This version is intentionally a no-op so Frame can record the reconciled version
-- without reintroducing obsolete policies/functions or colliding with existing policies.
select 1;
