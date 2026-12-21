-- Az Apple-belépés visszavonása fióktörléskor (elesites.md 4.8; az App Store-beküldés feltétele).
--
-- apple_signin_tokens: az Apple refresh tokenje felhasználónként. Az iPhone-os app az Apple-belépés után elküldi az
-- authorizationCode-ot (/api/auth/apple-token), a szerver beváltja és ide menti; a fióktörlés (/api/account/delete)
-- ezzel vonja vissza a hozzáférést az Apple-nél (lib/apple-signin.ts). Újabb belépéskor a sor frissül.
-- client_id: melyik app nevében (com.matrozkereso.app vagy com.matrozkereso.app.teszt); apple_sub: az Apple-fiók
-- azonosítója, a beváltáskor ellenőrizve.
--
-- Csak a szerver (service role) látja és írja: RLS be, szabály nincs, a kliensszerepeknek nincs joga.
-- A sor a fiók törlésekor törlődik (auth.users ON DELETE CASCADE).

CREATE TABLE IF NOT EXISTS public.apple_signin_tokens (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id text NOT NULL CHECK (client_id IN ('com.matrozkereso.app', 'com.matrozkereso.app.teszt')),
  apple_sub text NOT NULL CHECK (char_length(apple_sub) BETWEEN 1 AND 255),
  refresh_token text NOT NULL CHECK (char_length(refresh_token) BETWEEN 1 AND 4096),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.apple_signin_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.apple_signin_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.apple_signin_tokens TO service_role;
