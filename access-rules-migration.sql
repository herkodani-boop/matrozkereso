-- Jogosultsági szabályok szigorítása és feltöltési korlátok (2026-12).
-- A rls-security-migration.sql, az admin-platform-migration.sql és az ad-reports-migration.sql után futtatandó.
-- Többször is futtatható. Ellenőrzés utána: node scripts/check-flows.mjs (a teszt adatbázison).

-- 1) A meghívó-függvényeket csak a szerver hívhatja. Ugyanaz, mint a team-invitation-grants-migration.sql,
--    plusz rögzített search_path.
DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('create_boat_team_invitation', 'accept_boat_team_invitation')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.signature);
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, extensions, pg_temp', f.signature);
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public.revoke_application_contact(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_application_contact(uuid, uuid) TO authenticated;

-- 2) Részvétel az eseményeken. A saját válaszát a kapitány és az aktív csapattag adhatja meg; más válaszát
--    csak a kapitány kezelheti, és csak csapattagot vagy a hirdetéseire jelentkezőt vehet fel.
CREATE OR REPLACE FUNCTION public.owns_event(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.boat_events AS event
    WHERE event.id = p_event_id
      AND public.owns_boat(event.boat_id)
  );
$$;

REVOKE ALL ON FUNCTION public.owns_event(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_event(uuid) TO authenticated;

DROP POLICY IF EXISTS boat_event_attendees_insert_related ON public.boat_event_attendees;
CREATE POLICY boat_event_attendees_insert_related
ON public.boat_event_attendees
FOR INSERT
TO authenticated
WITH CHECK (
  (user_id = (SELECT auth.uid()) AND public.can_manage_event(event_id))
  OR (
    public.owns_event(event_id)
    AND (public.is_member_of_owned_boat(user_id) OR public.is_applicant_to_owned_ad(user_id))
  )
);

DROP POLICY IF EXISTS boat_event_attendees_update_related ON public.boat_event_attendees;
CREATE POLICY boat_event_attendees_update_related
ON public.boat_event_attendees
FOR UPDATE
TO authenticated
USING (
  public.owns_event(event_id)
  OR (user_id = (SELECT auth.uid()) AND public.can_manage_event(event_id))
)
WITH CHECK (
  public.owns_event(event_id)
  OR (user_id = (SELECT auth.uid()) AND public.can_manage_event(event_id))
);

DROP POLICY IF EXISTS boat_event_attendees_delete_related ON public.boat_event_attendees;
CREATE POLICY boat_event_attendees_delete_related
ON public.boat_event_attendees
FOR DELETE
TO authenticated
USING (
  public.owns_event(event_id)
  OR user_id = (SELECT auth.uid())
);

-- 3) A kapitány csak az aktív csapattagok teljes profilját látja. A korábbi tagok neve és e-mail-címe a
--    boat_team_members sorában marad meg, a visszahíváshoz ennyi elég.
CREATE OR REPLACE FUNCTION public.is_member_of_owned_boat(p_profile_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.boat_team_members AS member
    WHERE member.user_id = p_profile_user_id
      AND member.status = 'active'
      AND public.owns_boat(member.boat_id)
  );
$$;

-- 4) A kapitány a csapatlistán csak eltávolítani, a meghívóknál csak visszavonni tud. Taggá válni a meghívó
--    elfogadásával lehet, ezt a szerver végzi.
DROP POLICY IF EXISTS boat_team_members_update_owner ON public.boat_team_members;
CREATE POLICY boat_team_members_update_owner
ON public.boat_team_members
FOR UPDATE
TO authenticated
USING (public.owns_boat(boat_id))
WITH CHECK (public.owns_boat(boat_id) AND status = 'removed');

DROP POLICY IF EXISTS boat_team_invitations_update_owner ON public.boat_team_invitations;
CREATE POLICY boat_team_invitations_update_owner
ON public.boat_team_invitations
FOR UPDATE
TO authenticated
USING (public.owns_boat(boat_id))
WITH CHECK (public.owns_boat(boat_id) AND status = 'cancelled');

-- 5) A saját profil létrehozásakor az e-mail-cím a belépési cím, a moderálási mezők pedig alaphelyzetűek.
CREATE OR REPLACE FUNCTION public.set_own_profile_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL THEN
    SELECT account.email
    INTO NEW.email
    FROM auth.users AS account
    WHERE account.id = (SELECT auth.uid());

    NEW.is_deleted := false;
    NEW.deleted_at := NULL;
    NEW.is_banned := false;
    NEW.banned_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_own_profile_identity() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS set_own_profile_identity ON public.users;
CREATE TRIGGER set_own_profile_identity
BEFORE INSERT ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.set_own_profile_identity();

-- 6) Egy hirdetésre egy ember egyszer jelentkezhet. A meglévő ismétlések közül a legelőrébb tartó marad
--    (elfogadott, függő, elutasított), azonos állapotnál a legrégebbi.
WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY ad_id, user_id
      ORDER BY CASE status WHEN 'accepted' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, created_at, id
    ) AS position
  FROM public.applications
)
DELETE FROM public.applications AS application
USING ranked
WHERE ranked.id = application.id
  AND ranked.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS applications_one_per_user_per_ad_idx
ON public.applications (ad_id, user_id);

-- A visszavonást és a döntést a szerver végzi; a böngésző csak új jelentkezést adhat be, ezekkel a mezőkkel.
DROP POLICY IF EXISTS applications_delete_self ON public.applications;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.applications FROM PUBLIC, anon, authenticated;
GRANT INSERT (ad_id, user_id, message) ON TABLE public.applications TO authenticated;

-- 7) Bejelentéskor csak a bejelentő által megadott mezők írhatók, az elbírálás mezői nem.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.ad_reports FROM PUBLIC, anon, authenticated;
GRANT INSERT (ad_id, user_id, report_type, extra_text) ON TABLE public.ad_reports TO authenticated;

-- 8) Hirdetést és hajót a böngészőből nem lehet véglegesen törölni, így a bejelentések is megmaradnak az
--    elbírálásig. A felület a hirdetést elrejti, a végleges törlés a fióktörléssel jár.
DROP POLICY IF EXISTS ads_delete_owner ON public.ads;
DROP POLICY IF EXISTS boats_delete_owner ON public.boats;

-- 9) Képfeltöltés: csak kép, legfeljebb 5 MB. Az oldal feltöltés előtt ennél jóval kisebbre tömörít.
UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png']
WHERE id IN ('avatars', 'boats');
