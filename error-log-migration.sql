-- Hibanapló a próbaüzemhez: a szerver és a böngésző hibái ide kerülnek, és ha volt új, a napi jelentés levélben
-- összefoglalja (lib/error-log.ts). Csak a szerver írja és olvassa. A 30 napnál régebbi sorokat a napi futás törli.
CREATE TABLE IF NOT EXISTS public.app_errors (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source text NOT NULL CHECK (source IN ('server', 'browser')),
  message text NOT NULL,
  detail text,
  page_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS app_errors_created_idx ON public.app_errors (created_at);

ALTER TABLE public.app_errors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.app_errors FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.app_errors TO service_role;
