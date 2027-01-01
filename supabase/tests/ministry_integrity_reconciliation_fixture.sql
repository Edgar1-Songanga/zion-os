CREATE ROLE authenticated NOLOGIN;
CREATE TABLE public.ministry_programs (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  start_date date,
  end_date date
);
CREATE TABLE public.ministry_reports (
  id uuid PRIMARY KEY,
  title text NOT NULL
);
ALTER TABLE public.ministry_programs ENABLE ROW LEVEL SECURITY;
CREATE POLICY ministry_programs_member_read ON public.ministry_programs
  FOR SELECT TO authenticated USING (true);
INSERT INTO public.ministry_programs (id,name,start_date,end_date)
VALUES ('00000000-0000-4000-8000-000000000001','Programa válido','2027-01-01','2027-01-31');
INSERT INTO public.ministry_reports (id,title)
VALUES ('00000000-0000-4000-8000-000000000002','Relatório válido');
