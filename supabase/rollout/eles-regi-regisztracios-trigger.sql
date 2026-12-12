-- Csak az ÉLES adatbázisra kell (a tesztben nincs ilyen trigger; ott is lefuthat, nem árt).
-- 2026-12-12: az éles projektben a kezdeti időkből maradt egy on_auth_user_created trigger (a repóban sosem volt).
-- A regisztráció pillanatában létrehozta a public.users sort, de csak névvel, e-maillel és mindig 'mancsaft'
-- szereppel. Az app (lib/profile.ts, ensureProfile) a meglévő profilt nem írja felül, ezért a regisztrációkor
-- megadott telefonszám, születésnap és szint elveszett, a kezdőlap pedig újra elkérte őket.
-- A trigger nélkül az éles is úgy működik, mint a teszt: a profilt az app hozza létre a megerősítéskor vagy az első
-- belépéskor, a regisztrációs adatokból (user_metadata).
BEGIN;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- A már létrejött csonka profilok: a hiányzó telefonszám, születésnap és szint a regisztrációs adatokból.
-- Csak az üres mezőt tölti, a később kitöltöttet nem írja felül; a szerepet nem érinti.
UPDATE public.users AS profile
SET
  phone = COALESCE(NULLIF(trim(profile.phone), ''), NULLIF(trim(account.raw_user_meta_data->>'phone'), '')),
  birthdate = COALESCE(profile.birthdate, NULLIF(trim(account.raw_user_meta_data->>'birthdate'), '')::date),
  level = COALESCE(NULLIF(trim(profile.level), ''), NULLIF(trim(account.raw_user_meta_data->>'level'), ''))
FROM auth.users AS account
WHERE account.id = profile.id
  AND (
    (COALESCE(trim(profile.phone), '') = '' AND COALESCE(trim(account.raw_user_meta_data->>'phone'), '') <> '')
    OR (profile.birthdate IS NULL AND COALESCE(trim(account.raw_user_meta_data->>'birthdate'), '') <> '')
    OR (COALESCE(trim(profile.level), '') = '' AND COALESCE(trim(account.raw_user_meta_data->>'level'), '') <> '')
  );

COMMIT;

-- Ellenőrzés: üres kell legyen (nincs több ilyen trigger), és ne maradjon kiegészíthető profil.
SELECT 'trigger maradt' AS hiba, tgname::text AS nev FROM pg_trigger WHERE tgrelid = 'auth.users'::regclass AND tgname = 'on_auth_user_created'
UNION ALL
SELECT 'kiegészíthető profil', profile.id::text
FROM public.users AS profile JOIN auth.users AS account ON account.id = profile.id
WHERE (COALESCE(trim(profile.phone), '') = '' AND COALESCE(trim(account.raw_user_meta_data->>'phone'), '') <> '')
   OR (profile.birthdate IS NULL AND COALESCE(trim(account.raw_user_meta_data->>'birthdate'), '') <> '')
   OR (COALESCE(trim(profile.level), '') = '' AND COALESCE(trim(account.raw_user_meta_data->>'level'), '') <> '');
