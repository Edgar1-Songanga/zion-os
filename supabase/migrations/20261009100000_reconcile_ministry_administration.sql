-- Focused ministry data-integrity reconciliation.
-- The original migration also rewrote RLS policies. Those policies have since
-- been strengthened for verified ministry leaders and organization ownership;
-- the historical policy rewrites are preserved in migration-archive and must
-- not be replayed. Current ministry tables are already provisioned.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.ministry_programs'::regclass
      AND conname = 'ministry_programs_name_length_check'
  ) THEN
    ALTER TABLE public.ministry_programs
      ADD CONSTRAINT ministry_programs_name_length_check
      CHECK (length(trim(name)) BETWEEN 2 AND 160) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.ministry_programs'::regclass
      AND conname = 'ministry_programs_date_range_check'
  ) THEN
    ALTER TABLE public.ministry_programs
      ADD CONSTRAINT ministry_programs_date_range_check
      CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.ministry_reports'::regclass
      AND conname = 'ministry_reports_title_length_check'
  ) THEN
    ALTER TABLE public.ministry_reports
      ADD CONSTRAINT ministry_reports_title_length_check
      CHECK (length(trim(title)) BETWEEN 2 AND 240) NOT VALID;
  END IF;
END;
$$;

ALTER TABLE public.ministry_programs
  VALIDATE CONSTRAINT ministry_programs_name_length_check;
ALTER TABLE public.ministry_programs
  VALIDATE CONSTRAINT ministry_programs_date_range_check;
ALTER TABLE public.ministry_reports
  VALIDATE CONSTRAINT ministry_reports_title_length_check;
