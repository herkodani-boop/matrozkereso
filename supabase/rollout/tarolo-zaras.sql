-- Mindkét adatbázisra (2026-12-12). Az éles projekten a fejlesztés elejéről nyolc „Teszteléshez…” tárolószabály maradt
-- (a repóban sosem volt, a tesztben nincs meg): feltétel nélkül engedte mindenkinek, bejelentkezés nélkül is, az
-- olvasást, a feltöltést, a felülírást és a törlést. A profil- és a hajóképeket a storage_private_object_*_guard
-- szigorító szabályok eddig is védték, a többi tárolót (a napi mentéseket tartalmazó „mentesek”-et, a „versenynaptar”-at)
-- viszont nem.
-- 1) A régi szabályok törlése.
-- 2) Új szigorító szabály: a böngészőből (anon, authenticated) csak a két képtároló érhető el. A mentést, a
--    versenynaptárat és a fióktörlést a szerver a service role kulccsal végzi, arra a szabályok nem vonatkoznak.
BEGIN;

DO $$
DECLARE
  legacy record;
BEGIN
  FOR legacy IN
    SELECT policyname FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname LIKE 'Tesztel%'
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', legacy.policyname);
  END LOOP;
END $$;

DROP POLICY IF EXISTS storage_client_buckets_only ON storage.objects;
CREATE POLICY storage_client_buckets_only
ON storage.objects
AS RESTRICTIVE
FOR ALL
TO anon, authenticated
USING (bucket_id IN ('avatars', 'boats'))
WITH CHECK (bucket_id IN ('avatars', 'boats'));

COMMIT;

-- Ellenőrzés: üres kell legyen (nincs régi szabály, és megvan az új).
SELECT 'régi szabály maradt' AS hiba, policyname::text AS nev
FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname LIKE 'Tesztel%'
UNION ALL
SELECT 'hiányzik az új szabály', 'storage_client_buckets_only'
WHERE NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_client_buckets_only');
