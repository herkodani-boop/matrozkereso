-- Push-értesítés a telefonos alkalmazásban (elesites.md 4.8, 3. lépés).
--
-- push_devices: a telefonok Firebase-azonosítói (FCM token). Az app belépés után és minden indításkor elküldi a
-- szervernek (app/api/push/devices); kijelentkezéskor törli. Egy azonosító egyszerre egy felhasználóé: ha a telefonon
-- más lép be, a sor átkerül hozzá. Írni csak a szerver (service role) ír; a felhasználó a saját sorait látja és
-- törölheti. variant: melyik app (eles: com.matrozkereso.app, teszt: com.matrozkereso.app.teszt).
--
-- push_log: melyik értesítés ment ki kinek (user_id + kulcs, például „application-new:<id>”). Ezzel nem megy kétszer
-- ugyanaz, akkor sem, ha a küldést ketten egyszerre indítják. Csak a szerver látja; 90 nap után a napi futás törli.
--
-- email_preferences.push: a Profilom › Értesítések kapcsolója (alapból be).
--
-- Mindhárom sor törlődik a fiók törlésekor (auth.users ON DELETE CASCADE).

CREATE TABLE IF NOT EXISTS public.push_devices (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  variant text NOT NULL CHECK (variant IN ('eles', 'teszt')),
  token text NOT NULL UNIQUE CHECK (char_length(token) BETWEEN 20 AND 4096),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS push_devices_user_idx ON public.push_devices(user_id);

ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.push_devices FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.push_devices TO authenticated;
GRANT ALL ON TABLE public.push_devices TO service_role;

DROP POLICY IF EXISTS push_devices_select_own ON public.push_devices;
CREATE POLICY push_devices_select_own
ON public.push_devices
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS push_devices_delete_own ON public.push_devices;
CREATE POLICY push_devices_delete_own
ON public.push_devices
FOR DELETE
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE TABLE IF NOT EXISTS public.push_log (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key text NOT NULL CHECK (char_length(key) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

CREATE INDEX IF NOT EXISTS push_log_created_idx ON public.push_log(created_at);

ALTER TABLE public.push_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.push_log FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.push_log TO service_role;

ALTER TABLE public.email_preferences ADD COLUMN IF NOT EXISTS push boolean NOT NULL DEFAULT true;
