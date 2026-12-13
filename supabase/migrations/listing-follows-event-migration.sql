-- A hirdetés követi az eseményét, és a jelentkezők levelet kapnak, ha más napra vagy máshová kerül (2026-12).
-- Az admin-platform-migration.sql és a listing-event-link-migration.sql után futtatandó. Többször is futtatható.
-- Régebben a hirdetésen a régi nap maradt, ha a kapitány áttette az eseményt, és nyitva maradt, ha törölte.

-- 1) Mikor változott a hirdetés napja vagy helyszíne, mikor maradt el az eseménye, és ebből mit tud a jelentkező:
--    a jelentkezéskor látott vagy a legutóbbi levélben kapott napot és helyszínt. Ha eltér a mostanitól, levelet
--    kap (lib/listing-letters.ts).
ALTER TABLE public.ads
  ADD COLUMN IF NOT EXISTS facts_changed_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS known_facts jsonb;

CREATE INDEX IF NOT EXISTS ads_facts_changed_idx
ON public.ads (facts_changed_at)
WHERE facts_changed_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.mark_listing_facts_changed()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF (NEW.start_date, NEW.end_date, NEW.location, NEW.cancelled_at)
    IS DISTINCT FROM (OLD.start_date, OLD.end_date, OLD.location, OLD.cancelled_at) THEN
    NEW.facts_changed_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ads_mark_facts_changed ON public.ads;
CREATE TRIGGER ads_mark_facts_changed
BEFORE UPDATE ON public.ads
FOR EACH ROW
EXECUTE FUNCTION public.mark_listing_facts_changed();

-- 2) Az esemény változása átíródik a hirdetésére. A régi, eseményhez nem kötött hirdetést a kapitányi felülettel
--    azonos módon, cím, helyszín és kezdőnap szerint párosítjuk, és innentől hozzá is kötjük.
CREATE OR REPLACE FUNCTION public.sync_event_listings()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  linked uuid[];
BEGIN
  SELECT COALESCE(array_agg(ad.id), '{}')
  INTO linked
  FROM public.ads AS ad
  WHERE ad.boat_id = OLD.boat_id
    AND ad.is_deleted IS NOT TRUE
    AND (
      ad.event_id = OLD.id
      OR (
        ad.event_id IS NULL
        AND ad.cancelled_at IS NULL
        AND ad.commitment = 'egy-verseny'
        AND ad.start_date = OLD.start_date
        AND lower(btrim(ad.title)) = lower(btrim(OLD.title))
        AND lower(btrim(ad.location)) = lower(btrim(OLD.location))
      )
    );

  IF TG_OP = 'UPDATE' THEN
    UPDATE public.ads
    SET event_id = NEW.id,
        title = NEW.title,
        location = NEW.location,
        start_date = NEW.start_date,
        end_date = NEW.end_date,
        date_text = to_char(NEW.start_date, 'YYYY. MM. DD.') || COALESCE(' – ' || to_char(NEW.end_date, 'YYYY. MM. DD.'), '')
    WHERE id = ANY (linked);
    RETURN NEW;
  END IF;

  -- Törölt esemény: a hirdetése lezárul. Elmúlt eseménynél nincs teendő, az a hirdetés már lejárt.
  IF COALESCE(OLD.end_date, OLD.start_date) >= current_date THEN
    UPDATE public.ads
    SET is_active = false, cancelled_at = now()
    WHERE id = ANY (linked);

    -- Aki a csapat tagja vagy már az eseményen van, az az elmaradásról a csapat levelét kapja.
    UPDATE public.applications AS application
    SET known_facts = '{"cancelled": true}'
    WHERE application.ad_id = ANY (linked)
      AND (
        EXISTS (
          SELECT 1 FROM public.boat_event_attendees AS attendee
          WHERE attendee.event_id = OLD.id AND attendee.user_id = application.user_id
        )
        OR EXISTS (
          SELECT 1 FROM public.boat_team_members AS member
          WHERE member.boat_id = OLD.boat_id AND member.user_id = application.user_id AND member.status = 'active'
        )
      );
  END IF;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_event_listings() FROM PUBLIC, anon, authenticated;

-- 3) Jelentkezéskor feljegyezzük, milyen napra és helyszínre jelentkezett.
CREATE OR REPLACE FUNCTION public.remember_listing_facts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  SELECT jsonb_build_object('start_date', ad.start_date, 'end_date', ad.end_date, 'location', ad.location)
  INTO NEW.known_facts
  FROM public.ads AS ad
  WHERE ad.id = NEW.ad_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.remember_listing_facts() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS applications_remember_listing_facts ON public.applications;
CREATE TRIGGER applications_remember_listing_facts
BEFORE INSERT ON public.applications
FOR EACH ROW
EXECUTE FUNCTION public.remember_listing_facts();

-- 4) A közelgő események hirdetései már most igazodjanak. A jelentkezők ezt az állapotot ismerik meg alapnak, így a
--    migráció miatt senki sem kap levelet.
UPDATE public.ads AS ad
SET title = event.title,
    location = event.location,
    start_date = event.start_date,
    end_date = event.end_date,
    date_text = to_char(event.start_date, 'YYYY. MM. DD.') || COALESCE(' – ' || to_char(event.end_date, 'YYYY. MM. DD.'), '')
FROM public.boat_events AS event
WHERE ad.event_id = event.id
  AND ad.is_deleted IS NOT TRUE
  AND event.is_deleted IS NOT TRUE
  AND COALESCE(event.end_date, event.start_date) >= current_date
  AND (ad.title, ad.location, ad.start_date, ad.end_date)
    IS DISTINCT FROM (event.title, event.location, event.start_date, event.end_date);

UPDATE public.applications AS application
SET known_facts = jsonb_build_object('start_date', ad.start_date, 'end_date', ad.end_date, 'location', ad.location)
FROM public.ads AS ad
WHERE ad.id = application.ad_id
  AND application.known_facts IS NULL;

-- 5) A követés innentől él.
DROP TRIGGER IF EXISTS boat_events_sync_listings ON public.boat_events;
CREATE TRIGGER boat_events_sync_listings
AFTER UPDATE OF title, start_date, end_date, location ON public.boat_events
FOR EACH ROW
WHEN ((OLD.title, OLD.start_date, OLD.end_date, OLD.location) IS DISTINCT FROM (NEW.title, NEW.start_date, NEW.end_date, NEW.location))
EXECUTE FUNCTION public.sync_event_listings();

-- Törlés előtt fut, mert a résztvevők sorai és a hirdetés kötése a törléssel együtt eltűnnek.
DROP TRIGGER IF EXISTS boat_events_close_listings ON public.boat_events;
CREATE TRIGGER boat_events_close_listings
BEFORE DELETE ON public.boat_events
FOR EACH ROW
EXECUTE FUNCTION public.sync_event_listings();

-- 6) A kapitány teljes neve és profilképe többé nem nyilvános: a hirdetés oldala csak a keresztnevét írja ki, azt a
--    szerver olvassa ki. A nézetet más nem használja.
DROP VIEW IF EXISTS public.public_profiles;
