-- Marketing: Claude hetente (szerda este, lib/marketing-agent.ts) posztvázlatokat ír a Facebook-oldalra a közelgő
-- versenyekből, az új nyilvános hirdetésekből és az összesített számokból. Az üzemeltető az admin oldal Marketing részén
-- átírja, elveti vagy kiteszi őket; magától semmi nem kerül ki. Csak a szerver írja és olvassa.
CREATE TABLE IF NOT EXISTS public.marketing_drafts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- post: szöveges vagy képes poszt; reel: rövid videó ötlete (kézzel készül és kerül ki).
  kind text NOT NULL DEFAULT 'post' CHECK (kind IN ('post', 'reel')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  -- A javasolt kitételi időpont.
  suggested_at timestamptz,
  -- Képjavaslat szövegesen, és ha van, a kép címe (a hirdetés megosztási képe vagy az oldal egy képe).
  image_hint text,
  image_url text,
  -- A poszthoz csatolt link (a hirdetés oldala vagy a kezdőlap).
  link text,
  -- A kiemelt hirdetések azonosítói: egy hirdetést ne emeljünk ki kétszer.
  listing_ids uuid[] NOT NULL DEFAULT '{}',
  -- Ha a szövegben olyan szám van, ami nem szerepelt Claude bemenetében, itt a figyelmeztetés.
  check_note text,
  status text NOT NULL DEFAULT 'vazlat' CHECK (status IN ('vazlat', 'elvetve', 'kiteve')),
  fb_post_id text,
  -- A kitétel foglalása: két kattintás ne posztoljon kétszer.
  publish_started_at timestamptz,
  -- A futás nyoma: tokenek, egy esetleges hiba.
  agent_log jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS marketing_drafts_status_created_idx ON public.marketing_drafts (status, created_at DESC);

ALTER TABLE public.marketing_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketing_drafts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.marketing_drafts TO service_role;
