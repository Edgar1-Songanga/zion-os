-- HISTORICAL MIGRATION NEUTRALIZED AFTER LIVE-SCHEMA RECONCILIATION
-- Original SQL preserved at supabase/migration-archive/20261001_production_rls_performance_hardening.sql.
-- All four targeted FK indexes already exist. Historical RESA content/live SELECT policies are weaker than current audience, block and live-access controls and would be additive permissive RLS policies.
-- The production objects are already present with current authoritative definitions.
-- This version is intentionally a no-op so Frame can record the reconciled version
-- without reintroducing obsolete policies/functions or colliding with existing policies.
select 1;
