-- HISTORICAL RESA CONVERGENCE NEUTRALIZED AFTER LIVE AUTHORIZATION REVIEW
-- Original SQL preserved at supabase/migration-archive/20261008210000_resa_messaging_calling_convergence.sql.
-- Its self-insert policy would allow a user to add themselves to arbitrary conversations;
-- its ministry insert policy would remove the created_by = auth.uid() ownership guard.
-- The Realtime publication membership and required current policies are already present.
select 1;
