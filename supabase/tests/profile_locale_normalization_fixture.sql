\set ON_ERROR_STOP on
CREATE TABLE public.profiles(
  id uuid PRIMARY KEY,
  locale text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.profiles(id,locale) VALUES
 ('a8000000-0000-4000-8000-000000000001','pt'),
 ('a8000000-0000-4000-8000-000000000002','en'),
 ('a8000000-0000-4000-8000-000000000003',NULL);
