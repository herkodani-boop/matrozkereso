-- Az éles adatbázis régi eltéréseinek rendezése (2026-12-15), elesites.md 4.4.
--
-- 1. Időzóna: az ads.created_at és az applications.created_at élesen "timestamp without time zone" volt
--    (UTC falióra, mert a szerver és minden szerepkör UTC-n jár). A böngésző helyi időnek olvasta, ezért az
--    értesítésekben a jelentkezés ideje 1-2 órával korábbinak látszott. Átalakítás timestamptz-re,
--    a meglévő értékek UTC-ként értelmezve.
-- 2. Az élesen maradt kezdeti, nem használt oszlopok törlése:
--    users: hashed_password, boat_name, boat_type, boat_yardstick, boat_harbor, boat_crew_size,
--           boat_photo_url, crew_type, sailing_level, preferred_post, last_login_at, updated_at
--    applications: position, experience_level
--    A teszt adatbázison ezek az oszlopok nincsenek meg, ott a migráció semmit nem módosít.
--
-- Védelem: ha az oszlopok bármelyikében érték van (az updated_at kivételével, abban a létrehozás ideje van),
-- vagy egy public függvény törzse hivatkozik rájuk, a migráció hibával leáll és semmit nem módosít.
-- Az oszlopok törlése nem CASCADE: ha nézet, index vagy szabály függne tőlük, szintén leáll.
-- Többször is futtatható.

BEGIN;

DO $$
DECLARE
  col record;
  filled bigint;
  hit text;
BEGIN
  FOR col IN
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND (
        (table_name = 'users' AND column_name IN ('hashed_password', 'boat_name', 'boat_type', 'boat_yardstick', 'boat_harbor', 'boat_crew_size', 'boat_photo_url', 'crew_type', 'sailing_level', 'preferred_post', 'last_login_at'))
        OR (table_name = 'applications' AND column_name IN ('position', 'experience_level'))
      )
  LOOP
    EXECUTE format('SELECT count(%I) FROM public.%I', col.column_name, col.table_name) INTO filled;
    IF filled > 0 THEN
      RAISE EXCEPTION 'A(z) %.% oszlopban % érték van, nem töröljük.', col.table_name, col.column_name, filled;
    END IF;
  END LOOP;

  SELECT string_agg(p.proname, ', ') INTO hit
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.prosrc ~* '\m(hashed_password|boat_yardstick|boat_crew_size|boat_photo_url|boat_harbor|boat_type|crew_type|sailing_level|preferred_post|last_login_at)\M';
  IF hit IS NOT NULL THEN
    RAISE EXCEPTION 'Egy függvény hivatkozik a törlendő oszlopokra: %', hit;
  END IF;
END $$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['ads', 'applications'] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'created_at'
        AND data_type = 'timestamp without time zone'
    ) THEN
      EXECUTE format(
        'ALTER TABLE public.%I
           ALTER COLUMN created_at DROP DEFAULT,
           ALTER COLUMN created_at TYPE timestamp with time zone USING created_at AT TIME ZONE ''UTC'',
           ALTER COLUMN created_at SET DEFAULT now()',
        tbl
      );
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.users
  DROP COLUMN IF EXISTS hashed_password,
  DROP COLUMN IF EXISTS boat_name,
  DROP COLUMN IF EXISTS boat_type,
  DROP COLUMN IF EXISTS boat_yardstick,
  DROP COLUMN IF EXISTS boat_harbor,
  DROP COLUMN IF EXISTS boat_crew_size,
  DROP COLUMN IF EXISTS boat_photo_url,
  DROP COLUMN IF EXISTS crew_type,
  DROP COLUMN IF EXISTS sailing_level,
  DROP COLUMN IF EXISTS preferred_post,
  DROP COLUMN IF EXISTS last_login_at,
  DROP COLUMN IF EXISTS updated_at;

ALTER TABLE public.applications
  DROP COLUMN IF EXISTS "position",
  DROP COLUMN IF EXISTS experience_level;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- Eredmény: az érintett oszlopok típusa; a régi oszlopok száma 0 kell legyen.
SELECT
  (SELECT string_agg(table_name || '.created_at=' || data_type, ', ' ORDER BY table_name)
   FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name IN ('ads', 'applications') AND column_name = 'created_at') AS created_at_tipusok,
  (SELECT count(*)
   FROM information_schema.columns
   WHERE table_schema = 'public'
     AND ((table_name = 'users' AND column_name IN ('hashed_password', 'boat_name', 'boat_type', 'boat_yardstick', 'boat_harbor', 'boat_crew_size', 'boat_photo_url', 'crew_type', 'sailing_level', 'preferred_post', 'last_login_at', 'updated_at'))
       OR (table_name = 'applications' AND column_name IN ('position', 'experience_level')))) AS megmaradt_regi_oszlop;
