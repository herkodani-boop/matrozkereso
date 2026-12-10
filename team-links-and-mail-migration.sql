-- Találkozó időpontja, meghívó link a csapatnak és levelek a csapat eseményeiről (2026-12).
-- Az admin-platform-migration.sql, a team-leave-migration.sql és az email-log-migration.sql után futtatandó.
-- Többször is futtatható. Az új táblákat csak a szerver (service_role) éri el: a böngésző a végpontokon át
-- kapja meg, ami rá tartozik.

-- 1) Találkozó időpontja az eseményen. Nem kötelező.
ALTER TABLE public.boat_events ADD COLUMN IF NOT EXISTS meeting_time time(0);
GRANT INSERT (meeting_time), UPDATE (meeting_time) ON TABLE public.boat_events TO authenticated;

-- 2) Mi változott az eseményeken: ebből áll össze a napi összefoglaló és a sürgős levél (lib/team-digest.ts).
--    Nincs külső kulcsa, mert lemondáskor az esemény, fióktörléskor a hajó sora is eltűnik. A 30 napnál
--    régebbi sorokat a napi futás törli.
CREATE TABLE IF NOT EXISTS public.event_updates (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id uuid NOT NULL,
  boat_id uuid NOT NULL,
  boat_name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('new', 'changed', 'cancelled')),
  -- Az esemény a változás előtt; új eseménynél a felvett adatok.
  snapshot jsonb NOT NULL,
  -- Csak lemondásnál: kiket érint (aki nem mondta le), és közülük ki jelezte, hogy megy.
  affected_ids uuid[] NOT NULL DEFAULT '{}',
  going_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  urgent_sent_at timestamptz
);

CREATE INDEX IF NOT EXISTS event_updates_created_idx ON public.event_updates (created_at);
CREATE INDEX IF NOT EXISTS event_updates_boat_created_idx ON public.event_updates (boat_id, created_at);

CREATE OR REPLACE FUNCTION public.log_event_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  source public.boat_events%ROWTYPE;
  last_day date;
  update_kind text;
  owner_id uuid;
  boat_label text;
  affected uuid[] := '{}';
  going uuid[] := '{}';
BEGIN
  IF TG_OP = 'INSERT' THEN
    update_kind := 'new';
    source := NEW;
    last_day := COALESCE(NEW.end_date, NEW.start_date);
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.is_deleted
      OR (NEW.title, NEW.start_date, NEW.end_date, NEW.meeting_time, NEW.location)
        IS NOT DISTINCT FROM (OLD.title, OLD.start_date, OLD.end_date, OLD.meeting_time, OLD.location) THEN
      RETURN NEW;
    END IF;
    update_kind := 'changed';
    source := OLD;
    last_day := GREATEST(COALESCE(OLD.end_date, OLD.start_date), COALESCE(NEW.end_date, NEW.start_date));
  ELSE
    update_kind := 'cancelled';
    source := OLD;
    last_day := COALESCE(OLD.end_date, OLD.start_date);
  END IF;

  -- Elmúlt eseményről nem szólunk.
  IF last_day < current_date THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT boat.user_id, boat.name INTO owner_id, boat_label
  FROM public.boats AS boat
  WHERE boat.id = source.boat_id;

  IF TG_OP = 'DELETE' THEN
    SELECT
      COALESCE(array_agg(person.user_id), '{}'),
      COALESCE(array_agg(person.user_id) FILTER (WHERE answer.status = 'confirmed'), '{}')
    INTO affected, going
    FROM (
      SELECT member.user_id
      FROM public.boat_team_members AS member
      WHERE member.boat_id = OLD.boat_id AND member.status = 'active' AND member.user_id IS NOT NULL
      UNION
      SELECT attendee.user_id
      FROM public.boat_event_attendees AS attendee
      WHERE attendee.event_id = OLD.id
    ) AS person
    LEFT JOIN public.boat_event_attendees AS answer
      ON answer.event_id = OLD.id AND answer.user_id = person.user_id
    WHERE person.user_id IS DISTINCT FROM owner_id
      AND answer.status IS DISTINCT FROM 'declined';
  END IF;

  INSERT INTO public.event_updates (event_id, boat_id, boat_name, kind, snapshot, affected_ids, going_ids)
  VALUES (
    source.id,
    source.boat_id,
    COALESCE(NULLIF(btrim(boat_label), ''), 'Hajó'),
    update_kind,
    jsonb_build_object(
      'title', source.title,
      'type', source.type,
      'start_date', source.start_date,
      'end_date', source.end_date,
      'meeting_time', source.meeting_time,
      'location', source.location
    ),
    affected,
    going
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.log_event_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS boat_events_log_saved ON public.boat_events;
CREATE TRIGGER boat_events_log_saved
AFTER INSERT OR UPDATE ON public.boat_events
FOR EACH ROW
EXECUTE FUNCTION public.log_event_update();

-- Törlés előtt fut, mert a résztvevői sorok a törléssel együtt eltűnnek.
DROP TRIGGER IF EXISTS boat_events_log_deleted ON public.boat_events;
CREATE TRIGGER boat_events_log_deleted
BEFORE DELETE ON public.boat_events
FOR EACH ROW
EXECUTE FUNCTION public.log_event_update();

-- 3) Ki milyen levelet kér. Akinek nincs sora, az mindkettőt kapja.
CREATE TABLE IF NOT EXISTS public.email_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_digest boolean NOT NULL DEFAULT true,
  urgent boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4) A napi futás naplója: egy nap csak egyszer fut le, akárhányszor hívják.
CREATE TABLE IF NOT EXISTS public.job_runs (
  job text NOT NULL,
  run_on date NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  result jsonb,
  PRIMARY KEY (job, run_on)
);

-- A napi összefoglalót nem egy felhasználó indítja, ezért a levélnapló sorának nem kell gazda.
ALTER TABLE public.email_log ALTER COLUMN user_id DROP NOT NULL;
CREATE INDEX IF NOT EXISTS email_log_created_idx ON public.email_log (created_at);

-- 5) Meghívó link: hajónként egy élő link lehet. Aki megnyitja, kérheti a felvételét.
CREATE TABLE IF NOT EXISTS public.boat_invite_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boat_id uuid NOT NULL REFERENCES public.boats(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE CHECK (char_length(code) >= 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  disabled_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS boat_invite_links_one_live_idx
ON public.boat_invite_links (boat_id)
WHERE disabled_at IS NULL;

CREATE TABLE IF NOT EXISTS public.boat_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boat_id uuid NOT NULL REFERENCES public.boats(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  -- Mikor kapott a kapitány levelet erről a kérésről.
  captain_notified_at timestamptz,
  UNIQUE (boat_id, user_id)
);

CREATE INDEX IF NOT EXISTS boat_join_requests_pending_idx
ON public.boat_join_requests (boat_id, created_at)
WHERE status = 'pending';

-- A felvett tag és az elutasított kérő a csengőben kap értesítést.
ALTER TABLE public.crew_notices DROP CONSTRAINT IF EXISTS crew_notices_kind_check;
ALTER TABLE public.crew_notices
  ADD CONSTRAINT crew_notices_kind_check
  CHECK (kind IN ('event-cancelled', 'team-removed', 'member-left', 'team-approved', 'join-rejected'));

-- A kapitány felvesz valakit a csapatba. A tag a linken kérte a felvételét, így a beleegyezése megvan.
CREATE OR REPLACE FUNCTION public.approve_boat_join_request(p_request_id uuid, p_captain_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  request public.boat_join_requests%ROWTYPE;
  owner_id uuid;
  boat_label text;
  account_email text;
  person_name text;
  existing_id uuid;
BEGIN
  SELECT * INTO request
  FROM public.boat_join_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A kérés nem található.' USING ERRCODE = 'P0002';
  END IF;

  SELECT boat.user_id, boat.name INTO owner_id, boat_label
  FROM public.boats AS boat
  WHERE boat.id = request.boat_id;

  IF owner_id IS DISTINCT FROM p_captain_id THEN
    RAISE EXCEPTION 'Csak a hajó kapitánya dönthet a kérésről.' USING ERRCODE = '42501';
  END IF;

  IF request.status <> 'pending' THEN
    RAISE EXCEPTION 'Erről a kérésről már döntöttél.' USING ERRCODE = 'P0001';
  END IF;

  SELECT lower(btrim(account.email)) INTO account_email
  FROM auth.users AS account
  WHERE account.id = request.user_id;

  IF account_email IS NULL OR account_email = '' THEN
    RAISE EXCEPTION 'A fiókhoz nem tartozik e-mail-cím.' USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(NULLIF(btrim(profile.full_name), ''), 'Új csapattag') INTO person_name
  FROM public.users AS profile
  WHERE profile.id = request.user_id;

  -- Ugyanahhoz az emberhez két sor is tartozhat: egy korábbi tagság és egy e-mailes meghívó.
  SELECT member.id INTO existing_id
  FROM public.boat_team_members AS member
  WHERE member.boat_id = request.boat_id AND member.user_id = request.user_id;

  IF existing_id IS NOT NULL THEN
    DELETE FROM public.boat_team_members AS member
    WHERE member.boat_id = request.boat_id
      AND member.id <> existing_id
      AND lower(member.email::text) = account_email;
  ELSE
    SELECT member.id INTO existing_id
    FROM public.boat_team_members AS member
    WHERE member.boat_id = request.boat_id AND lower(member.email::text) = account_email;
  END IF;

  IF existing_id IS NOT NULL THEN
    UPDATE public.boat_team_members
    SET user_id = request.user_id,
        email = account_email,
        status = 'active',
        display_name = person_name,
        accepted_at = now(),
        role = 'Csapattag'
    WHERE id = existing_id;
  ELSE
    INSERT INTO public.boat_team_members (boat_id, user_id, email, invited_by, status, display_name, accepted_at, role)
    VALUES (request.boat_id, request.user_id, account_email, p_captain_id, 'active', person_name, now(), 'Csapattag')
    RETURNING id INTO existing_id;
  END IF;

  UPDATE public.boat_team_invitations
  SET status = 'accepted', accepted_at = now(), accepted_by_user_id = request.user_id
  WHERE boat_id = request.boat_id
    AND lower(invitee_email::text) = account_email
    AND status = 'pending';

  UPDATE public.boat_join_requests
  SET status = 'approved', decided_at = now()
  WHERE id = request.id;

  INSERT INTO public.crew_notices (user_id, kind, boat_name)
  VALUES (request.user_id, 'team-approved', boat_label);

  RETURN existing_id;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_boat_join_request(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_boat_join_request(uuid, uuid) TO service_role;

-- 6) Az új táblákhoz csak a szerver fér hozzá.
DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY['event_updates', 'email_preferences', 'job_runs', 'boat_invite_links', 'boat_join_requests'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', target);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', target);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO service_role', target);
  END LOOP;
END $$;
