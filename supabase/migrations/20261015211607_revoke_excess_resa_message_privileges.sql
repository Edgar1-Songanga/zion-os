REVOKE ALL PRIVILEGES ON TABLE public.resa_messages FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.resa_messages
  FROM authenticated;