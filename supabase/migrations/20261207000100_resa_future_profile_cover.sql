-- This migration is already fully installed in production and was reconciled against
-- the live catalog: cover_path, private storage bucket, three storage policies,
-- visibility/path RPCs and profile engagement statistics all match this definition.
-- The original SQL (including the accidental duplicate trailing fragment) is preserved at
-- supabase/migration-archive/20261207000100_resa_future_profile_cover.sql.
-- No schema work is required; record the pending historical version without replay.
select 1;
