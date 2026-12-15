-- Felhasználó bejelentése és letiltása.
--
-- user_reports: egy felhasználó bejelent egy másikat (jelentkezésből, csapatból, hirdetésből). Az admin oldalon
-- bírálják el; érvényes bejelentésnél a fiók letiltható (a meglévő admin_soft_delete_user + Auth-tiltás).
-- A bejelentő csak a saját bejelentéseit látja; írni csak a szerver (service role) ír.
--
-- user_blocks: egy felhasználó letilt egy másikat. Kölcsönösen hat: egymás hirdetéseit (belépve) nem látják, és
-- egymás hirdetésére nem jelentkezhetnek. A letiltó csak a saját letiltásait látja; a letiltott semmit.
--
-- Mindkét tábla sora törlődik a fiók törlésekor (public.users ON DELETE CASCADE).

CREATE TABLE IF NOT EXISTS public.user_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reported_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('zaklatas', 'serto', 'hamis', 'spam', 'csalas', 'egyeb')),
  context text NOT NULL CHECK (context IN ('jelentkezes', 'csapat', 'hirdetes')),
  ad_id uuid REFERENCES public.ads(id) ON DELETE SET NULL,
  details text CHECK (details IS NULL OR char_length(details) <= 1000),
  evaluation_status text NOT NULL DEFAULT 'pending' CHECK (evaluation_status IN ('pending', 'valid', 'invalid')),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reporter_id <> reported_id)
);

CREATE INDEX IF NOT EXISTS user_reports_reported_idx ON public.user_reports(reported_id);
CREATE INDEX IF NOT EXISTS user_reports_reporter_idx ON public.user_reports(reporter_id);
CREATE INDEX IF NOT EXISTS user_reports_status_idx ON public.user_reports(evaluation_status, created_at);
-- Egy embert egyszerre csak egy elbíráláson lévő bejelentéssel lehet bejelenteni.
CREATE UNIQUE INDEX IF NOT EXISTS user_reports_one_pending_idx
  ON public.user_reports(reporter_id, reported_id) WHERE evaluation_status = 'pending';

ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.user_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_reports TO authenticated;
GRANT ALL ON TABLE public.user_reports TO service_role;

DROP POLICY IF EXISTS user_reports_select_own ON public.user_reports;
CREATE POLICY user_reports_select_own
ON public.user_reports
FOR SELECT
TO authenticated
USING (reporter_id = (SELECT auth.uid()));

CREATE TABLE IF NOT EXISTS public.user_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE INDEX IF NOT EXISTS user_blocks_blocked_idx ON public.user_blocks(blocked_id);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.user_blocks FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_blocks TO authenticated;
GRANT ALL ON TABLE public.user_blocks TO service_role;

DROP POLICY IF EXISTS user_blocks_select_own ON public.user_blocks;
CREATE POLICY user_blocks_select_own
ON public.user_blocks
FOR SELECT
TO authenticated
USING (blocker_id = (SELECT auth.uid()));

-- Igaz, ha a belépett felhasználó és a másik között bármelyik irányban van letiltás.
CREATE OR REPLACE FUNCTION public.is_blocked_with(p_other uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_other IS NOT NULL
    AND (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.user_blocks AS block
      WHERE (block.blocker_id = (SELECT auth.uid()) AND block.blocked_id = p_other)
         OR (block.blocker_id = p_other AND block.blocked_id = (SELECT auth.uid()))
    );
$$;

REVOKE ALL ON FUNCTION public.is_blocked_with(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_blocked_with(uuid) TO authenticated, service_role;

-- Belépve a letiltással érintett fél hirdetései nem látszanak (Szabad helyek, kezdőlap, értesítések).
DROP POLICY IF EXISTS ads_hide_blocked ON public.ads;
CREATE POLICY ads_hide_blocked
ON public.ads
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (NOT public.is_blocked_with(user_id));

-- Letiltásnál nincs jelentkezés egymás hirdetésére, és elutasított jelentkezés sem éled újra.
-- BEFORE trigger, ezért az RLS-ellenőrzés előtt fut: a jelentkező ezt az üzenetet kapja.
CREATE OR REPLACE FUNCTION public.prevent_blocked_application()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  listing_owner_id uuid;
BEGIN
  IF NEW.status NOT IN ('pending', 'accepted') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.user_id IS NOT DISTINCT FROM OLD.user_id THEN
    RETURN NEW;
  END IF;

  SELECT listing.user_id INTO listing_owner_id FROM public.ads AS listing WHERE listing.id = NEW.ad_id;
  IF listing_owner_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.user_blocks AS block
    WHERE (block.blocker_id = listing_owner_id AND block.blocked_id = NEW.user_id)
       OR (block.blocker_id = NEW.user_id AND block.blocked_id = listing_owner_id)
  ) THEN
    RAISE EXCEPTION 'Erre a hirdetésre nem jelentkezhetsz.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_blocked_application() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS prevent_blocked_application ON public.applications;
CREATE TRIGGER prevent_blocked_application
BEFORE INSERT OR UPDATE OF status, user_id ON public.applications
FOR EACH ROW
EXECUTE FUNCTION public.prevent_blocked_application();
