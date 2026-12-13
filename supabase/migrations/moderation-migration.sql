-- Moderálás: Claude ellenőrzi a nyilvános szövegeket (hirdetés, hajó, esemény, profilnév) és a feltöltött képeket
-- (hajókép, profilkép), lib/moderation.ts. Minden ellenőrzött tartalomváltozatról egy sor (a lenyomat alapján nem
-- nézzük meg kétszer ugyanazt); a gyanúsakat az admin oldal Moderálás része mutatja, ott dönt az üzemeltető.
-- Csak a szerver írja és olvassa; a tartalom gazdájának fióktörlésekor törlődik.
CREATE TABLE IF NOT EXISTS public.moderation_checks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('listing', 'boat', 'event', 'profile', 'boat_image', 'avatar')),
  record_id text NOT NULL,
  owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  content_hash text NOT NULL,
  verdict text NOT NULL CHECK (verdict IN ('ok', 'flagged')),
  categories text[] NOT NULL DEFAULT '{}',
  -- Claude egymondatos indoklása, és a kifogásolt szöveg vagy kép címe az üzemeltetőnek.
  reason text,
  excerpt text,
  -- held: a hirdetést elrejtettük; image_removed: a képet töröltük; none: csak jelzés.
  action text NOT NULL DEFAULT 'none' CHECK (action IN ('none', 'held', 'image_removed')),
  -- A gyanúsaknál: open (döntésre vár), approved (rendben), removed (eltávolítva).
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'approved', 'removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE (kind, record_id, content_hash)
);

CREATE INDEX IF NOT EXISTS moderation_checks_open_idx ON public.moderation_checks (verdict, status, created_at DESC);

ALTER TABLE public.moderation_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.moderation_checks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.moderation_checks TO service_role;

-- A moderálás a gyanús hirdetést kikapcsolja (is_active = false). A tulajdonos a saját hirdetését módosíthatja
-- (ads_update_owner), ezért a visszakapcsolást csak a szerver (service_role: admin oldal, moderálási döntés)
-- végezheti; a felületen a tulajdonosnak amúgy sincs ilyen gombja.
CREATE OR REPLACE FUNCTION public.prevent_ad_reactivation_by_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND OLD.is_active IS FALSE AND NEW.is_active IS TRUE THEN
    RAISE EXCEPTION 'Ezt a hirdetést csak adminisztrátor kapcsolhatja vissza.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_ad_reactivation_by_user ON public.ads;
CREATE TRIGGER prevent_ad_reactivation_by_user
BEFORE UPDATE OF is_active ON public.ads
FOR EACH ROW
EXECUTE FUNCTION public.prevent_ad_reactivation_by_user();
