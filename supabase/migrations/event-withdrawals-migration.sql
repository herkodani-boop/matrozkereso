-- Lemondások a kapitánynak. Ha valaki előbb jelezte, hogy megy, majd mégsem, a kapitány levelet kap róla
-- (lib/attendance-letters.ts): 3 napon belüli eseménynél azonnal, egyébként az esti összefoglalóban.
-- Egy sor egy ember egy eseményre. A captain_knows azt mutatja, hogy a kapitány tudja-e már a lemondást; a mostani
-- válasszal összevetve ebből derül ki, hogy „mégsem tud jönni” vagy „mégis jön” levél kell-e.
-- A user_id-nek szándékosan nincs külső kulcsa: ha valaki a fiókját törli, a kapitánynak arról is tudnia kell.
CREATE TABLE IF NOT EXISTS public.event_withdrawals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id uuid NOT NULL REFERENCES public.boat_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  captain_knows boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

ALTER TABLE public.event_withdrawals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.event_withdrawals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.event_withdrawals TO service_role;

-- Minden útvonalon jegyez: válasz az oldalon vagy a levélből, kilépés a csapatból, fióktörlés.
CREATE OR REPLACE FUNCTION public.track_event_withdrawal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  target_event uuid;
  person uuid;
  was_going boolean := false;
  is_going boolean := false;
  owner_id uuid;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    target_event := OLD.event_id;
    person := OLD.user_id;
    was_going := OLD.status = 'confirmed';
  END IF;
  IF TG_OP <> 'DELETE' THEN
    target_event := NEW.event_id;
    person := NEW.user_id;
    is_going := NEW.status = 'confirmed';
  END IF;
  IF was_going = is_going THEN
    RETURN NULL;
  END IF;

  SELECT boat.user_id INTO owner_id
  FROM public.boat_events AS event
  JOIN public.boats AS boat ON boat.id = event.boat_id
  WHERE event.id = target_event AND COALESCE(event.end_date, event.start_date) >= current_date;

  -- Elmúlt vagy éppen törlődő esemény, illetve a kapitány saját válasza: nincs kinek szólni.
  IF owner_id IS NULL OR owner_id = person THEN
    RETURN NULL;
  END IF;

  IF auth.uid() = owner_id THEN
    -- Amit a kapitány maga állít át, azt tudja.
    UPDATE public.event_withdrawals
    SET captain_knows = NOT is_going
    WHERE event_id = target_event AND user_id = person;
  ELSIF was_going THEN
    INSERT INTO public.event_withdrawals (event_id, user_id)
    VALUES (target_event, person)
    ON CONFLICT (event_id, user_id) DO NOTHING;
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.track_event_withdrawal() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS boat_event_attendees_track_withdrawal ON public.boat_event_attendees;
CREATE TRIGGER boat_event_attendees_track_withdrawal
AFTER INSERT OR UPDATE OF status OR DELETE ON public.boat_event_attendees
FOR EACH ROW
EXECUTE FUNCTION public.track_event_withdrawal();
