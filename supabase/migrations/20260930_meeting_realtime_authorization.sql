-- HISTORICAL MIGRATION NEUTRALIZED AFTER LIVE-SCHEMA RECONCILIATION
-- Original SQL preserved at supabase/migration-archive/20260930_meeting_realtime_authorization.sql.
-- All four meeting Broadcast/Presence policies already exist in production with the intended participant, room-open and unlocked checks. Replaying CREATE POLICY would fail on duplicate policy names.
-- The production objects are already present with current authoritative definitions.
-- This version is intentionally a no-op so Frame can record the reconciled version
-- without reintroducing obsolete policies/functions or colliding with existing policies.
select 1;
