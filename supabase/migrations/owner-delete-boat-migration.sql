-- A kapitány a fiókja törlése nélkül is törölheti a hajóját (elesites.md 4.2; 2026-12-22).
--
-- A törlés elrejtés (is_deleted), mint az admin oldalon: a sorok és a hajókép megmaradnak, és az admin visszaállíthatja.
--   * owner_soft_delete_boat: a szerver (app/api/boats/delete) hívja, a tulajdonost ő is, a függvény is ellenőrzi.
--     A jövőbeli események elmaradnak (csengő és levél a csapatnak, mint az esemény törlésénél), az élő hirdetések
--     lezárulnak (a jelentkezők levelét a lib/listing-letters.ts küldi), a meghívó linkek, meghívók és kérések megszűnnek.
--   * admin_restore_boat: visszahozza a hajót és a vele együtt elrejtett eseményeket, hirdetéseket. Az elmaradtként
--     lezárt hirdetés lezárva marad, mert a jelentkezői már megkapták a levelet.
--   * Egy felhasználónak egy élő hajója lehet; az elrejtett hajó nem akadálya az újnak.
--   * Az elrejtett esemény végleges törléséről (fióktörlés) a csapat nem kap még egyszer értesítést.
-- A fiók szerepét a boats_sync_owner_role trigger állítja át. Többször is futtatható.

-- Az élesen a régi szabály az elrejtett hajót is számolta, így törlés után nem lehetett volna újat felvenni.
ALTER TABLE public.boats DROP CONSTRAINT IF EXISTS boats_user_id_unique;
DROP INDEX IF EXISTS public.boats_user_id_unique;
CREATE UNIQUE INDEX IF NOT EXISTS boats_one_live_per_user_idx
ON public.boats (user_id)
WHERE is_deleted IS NOT TRUE;

CREATE OR REPLACE FUNCTION public.owner_soft_delete_boat(p_boat_id uuid, p_owner_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  boat_label text;
  deleted_on timestamptz := now();
BEGIN
  SELECT boat.name INTO boat_label
  FROM public.boats AS boat
  WHERE boat.id = p_boat_id AND boat.user_id = p_owner_id AND boat.is_deleted IS NOT TRUE
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- A csengő: ugyanaz, mint a notify_event_cancelled triggerben.
  INSERT INTO public.crew_notices (user_id, kind, boat_name, title, event_date)
  SELECT recipient.user_id, 'event-cancelled', boat_label, event.title, event.start_date
  FROM public.boat_events AS event
  CROSS JOIN LATERAL (
    SELECT member.user_id
    FROM public.boat_team_members AS member
    WHERE member.boat_id = p_boat_id AND member.status = 'active' AND member.user_id IS NOT NULL
    UNION
    SELECT attendee.user_id
    FROM public.boat_event_attendees AS attendee
    WHERE attendee.event_id = event.id
  ) AS recipient
  WHERE event.boat_id = p_boat_id
    AND event.is_deleted IS NOT TRUE
    AND COALESCE(event.end_date, event.start_date) >= current_date
    AND recipient.user_id IS DISTINCT FROM p_owner_id;

  -- A levél és a push naplója: ugyanaz, mint a log_event_update triggerben.
  INSERT INTO public.event_updates (event_id, boat_id, boat_name, kind, snapshot, affected_ids, going_ids)
  SELECT
    event.id,
    p_boat_id,
    COALESCE(NULLIF(btrim(boat_label), ''), 'Hajó'),
    'cancelled',
    jsonb_build_object(
      'title', event.title,
      'type', event.type,
      'start_date', event.start_date,
      'end_date', event.end_date,
      'meeting_time', event.meeting_time,
      'location', event.location
    ),
    people.affected,
    people.going
  FROM public.boat_events AS event
  CROSS JOIN LATERAL (
    SELECT
      COALESCE(array_agg(person.user_id), '{}') AS affected,
      COALESCE(array_agg(person.user_id) FILTER (WHERE answer.status = 'confirmed'), '{}') AS going
    FROM (
      SELECT member.user_id
      FROM public.boat_team_members AS member
      WHERE member.boat_id = p_boat_id AND member.status = 'active' AND member.user_id IS NOT NULL
      UNION
      SELECT attendee.user_id
      FROM public.boat_event_attendees AS attendee
      WHERE attendee.event_id = event.id
    ) AS person
    LEFT JOIN public.boat_event_attendees AS answer
      ON answer.event_id = event.id AND answer.user_id = person.user_id
    WHERE person.user_id IS DISTINCT FROM p_owner_id
      AND answer.status IS DISTINCT FROM 'declined'
  ) AS people
  WHERE event.boat_id = p_boat_id
    AND event.is_deleted IS NOT TRUE
    AND COALESCE(event.end_date, event.start_date) >= current_date;

  -- A korábban lezárt hirdetés el nem bírált jelentkezőinek nem írunk.
  UPDATE public.applications AS application
  SET known_facts = '{"cancelled": true}'
  FROM public.ads AS ad
  WHERE ad.id = application.ad_id
    AND ad.boat_id = p_boat_id
    AND ad.is_deleted IS NOT TRUE
    AND ad.cancelled_at IS NULL
    AND ad.is_active IS NOT TRUE
    AND application.status = 'pending';

  -- Ami még nem járt le, az elmarad. Az utolsó nap ugyanaz, mint a lib/ad-visibility.ts-ben.
  UPDATE public.ads AS ad
  SET is_active = false, cancelled_at = deleted_on
  WHERE ad.boat_id = p_boat_id
    AND ad.is_deleted IS NOT TRUE
    AND ad.cancelled_at IS NULL
    AND COALESCE(
      CASE ad.commitment WHEN 'egy-verseny' THEN ad.start_date WHEN 'szezon' THEN ad.end_date END,
      current_date
    ) >= current_date;

  UPDATE public.ads
  SET is_deleted = true, deleted_at = deleted_on
  WHERE boat_id = p_boat_id AND is_deleted IS NOT TRUE;
  -- Külön lépés: a set_ad_deletion_reason trigger a szerver törlését adminénak írja, és az az admin statisztikájában
  -- a kapitány rovására menne.
  UPDATE public.ads
  SET deletion_reason = 'owner'
  WHERE boat_id = p_boat_id AND is_deleted IS TRUE AND deleted_at = deleted_on;

  UPDATE public.boat_events
  SET is_deleted = true, deleted_at = deleted_on
  WHERE boat_id = p_boat_id AND is_deleted IS NOT TRUE;

  UPDATE public.boat_invite_links
  SET disabled_at = deleted_on
  WHERE boat_id = p_boat_id AND disabled_at IS NULL;

  DELETE FROM public.boat_join_requests
  WHERE boat_id = p_boat_id AND status = 'pending';

  UPDATE public.boat_team_invitations
  SET status = 'cancelled'
  WHERE boat_id = p_boat_id AND status = 'pending';

  UPDATE public.boat_team_members
  SET status = 'removed'
  WHERE boat_id = p_boat_id AND status = 'invited';

  UPDATE public.boats
  SET is_deleted = true, deleted_at = deleted_on
  WHERE id = p_boat_id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.owner_soft_delete_boat(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_soft_delete_boat(uuid, uuid) TO service_role;

-- Visszatérés: 'ok', 'not-found' (nincs ilyen törölt hajó), 'owner-deleted' (a kapitány le van tiltva), vagy
-- 'owner-has-boat' (közben új hajót vett fel).
CREATE OR REPLACE FUNCTION public.admin_restore_boat(p_boat_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  owner_id uuid;
  deleted_on timestamptz;
BEGIN
  SELECT boat.user_id, boat.deleted_at INTO owner_id, deleted_on
  FROM public.boats AS boat
  WHERE boat.id = p_boat_id AND boat.is_deleted IS TRUE
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN 'not-found';
  END IF;

  IF EXISTS (SELECT 1 FROM public.users AS account WHERE account.id = owner_id AND account.is_deleted IS TRUE) THEN
    RETURN 'owner-deleted';
  END IF;
  IF EXISTS (SELECT 1 FROM public.boats AS other WHERE other.user_id = owner_id AND other.is_deleted IS NOT TRUE) THEN
    RETURN 'owner-has-boat';
  END IF;

  UPDATE public.boats
  SET is_deleted = false, deleted_at = NULL
  WHERE id = p_boat_id;

  UPDATE public.ads
  SET is_deleted = false, deleted_at = NULL, deletion_reason = NULL
  WHERE boat_id = p_boat_id AND is_deleted IS TRUE AND deleted_at = deleted_on;

  UPDATE public.boat_events
  SET is_deleted = false, deleted_at = NULL
  WHERE boat_id = p_boat_id AND is_deleted IS TRUE AND deleted_at = deleted_on;

  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_restore_boat(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_restore_boat(uuid) TO service_role;

-- Aminek az elmaradásáról a csapat már értesült, arról a végleges törléskor nem szólunk újra.
DROP TRIGGER IF EXISTS boat_events_notify_cancelled ON public.boat_events;
CREATE TRIGGER boat_events_notify_cancelled
BEFORE DELETE ON public.boat_events
FOR EACH ROW
WHEN (OLD.is_deleted IS NOT TRUE)
EXECUTE FUNCTION public.notify_event_cancelled();

DROP TRIGGER IF EXISTS boat_events_log_deleted ON public.boat_events;
CREATE TRIGGER boat_events_log_deleted
BEFORE DELETE ON public.boat_events
FOR EACH ROW
WHEN (OLD.is_deleted IS NOT TRUE)
EXECUTE FUNCTION public.log_event_update();
