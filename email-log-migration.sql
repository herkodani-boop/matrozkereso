-- Hány levelet indított egy fiók: ebből számoljuk a napi keretet (lib/email-quota.ts).
-- Csak a szerver írja és olvassa. Címzettet és tartalmat nem tárol.
CREATE TABLE IF NOT EXISTS public.email_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  recipients integer NOT NULL CHECK (recipients > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_log_user_created_idx
ON public.email_log (user_id, created_at DESC);

ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.email_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.email_log TO service_role;
