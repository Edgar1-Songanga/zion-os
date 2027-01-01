-- HISTORICAL MIGRATION NEUTRALIZED AFTER LIVE-SECURITY RECONCILIATION
-- Original SQL preserved at supabase/migration-archive/20261006204500_fix_resa_community_rls_recursion.sql.
-- The installed moderator helper binds p_user_id to auth.uid(), and community policies preserve member access and restrict self-updates to leaving as a normal member. The archived version removes these safeguards and would allow self-promotion or break private-community member access.
-- Current production definitions are intentionally retained; this migration must not downgrade them.
select 1;
