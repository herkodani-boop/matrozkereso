-- Data consistency migration
-- 1) (Kivéve, 2026-11.) A users.role egyszeri átírása 'kapitany'/'mancsaft' értékekre. A mai regisztráció
--    'skipper'-t ír, így az átírás ellentmondana neki, a kód pedig nem a role alapján dönt.

-- 2) Ensure ads.is_active exists and defaults to true
ALTER TABLE ads
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

UPDATE ads
SET is_active = true
WHERE is_active IS NULL;

ALTER TABLE ads
ALTER COLUMN is_active SET DEFAULT true,
ALTER COLUMN is_active SET NOT NULL;

-- 3) (Kivéve, 2026-11.) A régi egyposztos hirdetések egyszeri átírása. A crew-roles-migration.sql óta egy
--    hirdetésnek több posztja is lehet; ez az átírás mindet egyetlen elemre vágná vissza, és az új szerepeket
--    (taktikus, nagyvitorla, orrvitorla, árboc, orr) 'mancsaft'-ra cserélné. A posztok rendezését ma a
--    crew-roles-migration.sql végzi, adatvesztés nélkül.

-- 4) Helpful indexes
CREATE INDEX IF NOT EXISTS idx_ads_is_active ON ads(is_active);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
