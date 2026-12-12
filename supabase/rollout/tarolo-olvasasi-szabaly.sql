-- Mindkét adatbázisra (2026-12-12). A két nyilvános tároló (avatars, boats) tág olvasási szabálya: a Supabase Security
-- Advisor szerint vele bárki listázhatná a fájlokat. Valójában a storage_private_object_select_guard (szigorító szabály)
-- eddig is csak a saját fájlok olvasását engedte, a nyilvános képlinkek pedig olvasási szabály nélkül is működnek. A szabály
-- így fölösleges; a törlésével a figyelmeztetés is megszűnik. A saját fájlok szabályai (avatars_select_own,
-- boats_select_own_image) maradnak, a feltöltéshez azok kellenek.
DROP POLICY IF EXISTS storage_public_read ON storage.objects;

-- Ellenőrzés: üres kell legyen.
SELECT policyname FROM pg_policies
WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_read';
