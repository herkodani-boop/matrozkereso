-- Egységes helyszín: place_key a hajó bázis kikötőjéhez (boats.harbor), a hirdetés helyszínéhez (ads.location)
-- és az esemény helyszínéhez (boat_events.location).
--
-- A szabad szöveg megmarad; mellé a szerver (trigger) mindig kiszámítja a lib/places.ts szerinti település kulcsát,
-- vagy null-t ír, ha nincs egyezés. A kliens nem tud más értéket beírni: a trigger minden mentéskor felülírja.
-- A keresési alakok listáját a scripts/generate-place-sql.mjs állítja elő a lib/places.ts-ből; ezt a fájlt ne kézzel
-- szerkeszd.
--
-- Egyszeri feltöltés a végén: a meglévő sorok place_key-jét pótolja, miközben a naplózó és az updated_at triggerek
-- szünetelnek (a feltöltés nem módosítás, ne menjen belőle levél és napló).

BEGIN;

ALTER TABLE public.boats ADD COLUMN IF NOT EXISTS place_key text;
ALTER TABLE public.ads ADD COLUMN IF NOT EXISTS place_key text;
ALTER TABLE public.boat_events ADD COLUMN IF NOT EXISTS place_key text;

-- Összehasonlítható alak: kisbetű, ékezet nélkül, minden más jel szóköz (lib/places.ts normalizePlaceText).
CREATE OR REPLACE FUNCTION public.normalize_place_text(value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT btrim(regexp_replace(
    lower(translate(coalesce(value, ''), 'áéíóöőúüűÁÉÍÓÖŐÚÜŰ', 'aeiooouuuaeiooouuu')),
    '[^a-z0-9]+', ' ', 'g'
  ))
$$;

-- A szövegben egész szóként szereplő leghosszabb ismert alak települése; nincs egyezés: null.
CREATE OR REPLACE FUNCTION public.place_key_for(value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT a.place_key
  FROM (VALUES
      ('balatonvonyarcvashegy', 'vonyarcvashegy'),
      ('balatonabrahamhegy', 'abrahamhegy'),
      ('badacsonytordemic', 'badacsony'),
      ('balatongyenesdias', 'gyenesdias'),
      ('balatonmariafurdo', 'balatonmariafurdo'),
      ('furedi yacht club', 'balatonfured'),
      ('balatonakarattya', 'balatonakarattya'),
      ('balatonbadacsony', 'badacsony'),
      ('balatonkeszthely', 'keszthely'),
      ('balatonszigliget', 'szigliget'),
      ('balatonfoldvari', 'balatonfoldvar'),
      ('balatonorvenyes', 'orvenyes'),
      ('balatonpaloznak', 'paloznak'),
      ('balatonrevfulop', 'revfulop'),
      ('badacsonytomaj', 'badacsony'),
      ('balatonalsoors', 'alsoors'),
      ('balatonederics', 'balatonederics'),
      ('balatonfenyves', 'balatonfenyves'),
      ('balatonfoldvar', 'balatonfoldvar'),
      ('balatonszantod', 'szantod'),
      ('balatonszarszo', 'balatonszarszo'),
      ('balatonszepezd', 'balatonszepezd'),
      ('balatonvilagos', 'balatonvilagos'),
      ('balatonzamardi', 'zamardi'),
      ('vonyarcvashegy', 'vonyarcvashegy'),
      ('balatonalmadi', 'balatonalmadi'),
      ('balatonaszofo', 'aszofo'),
      ('balatonbereny', 'balatonbereny'),
      ('balatonboglar', 'balatonboglar'),
      ('balatoncsopak', 'csopak'),
      ('balatonfonyod', 'fonyod'),
      ('balatonfuredi', 'balatonfured'),
      ('balatongyorok', 'balatongyorok'),
      ('balatonkenese', 'balatonkenese'),
      ('balatonsiofok', 'siofok'),
      ('balatonszemes', 'balatonszemes'),
      ('balatontihany', 'tihany'),
      ('balatonudvari', 'balatonudvari'),
      ('balatonakali', 'balatonakali'),
      ('balatonfured', 'balatonfured'),
      ('balatonfuzfo', 'balatonfuzfo'),
      ('balatonlelle', 'balatonlelle'),
      ('balatonlovas', 'lovas'),
      ('balatonoszod', 'balatonoszod'),
      ('balatonzanka', 'zanka'),
      ('szabadifurdo', 'siofok'),
      ('abrahamhegy', 'abrahamhegy'),
      ('deli kikoto', 'balatonfured'),
      ('fenekpuszta', 'keszthely'),
      ('abadszalok', 'abadszalok'),
      ('fertorakos', 'fertorakos'),
      ('gyenesdias', 'gyenesdias'),
      ('mariafurdo', 'balatonmariafurdo'),
      ('szantodrev', 'szantod'),
      ('tiszafured', 'tiszafured'),
      ('akarattya', 'balatonakarattya'),
      ('badacsony', 'badacsony'),
      ('keszthely', 'keszthely'),
      ('spartacus', 'balatonfoldvar'),
      ('szigliget', 'szigliget'),
      ('tihanyrev', 'tihany'),
      ('bdacsony', 'badacsony'),
      ('budapest', 'budapest'),
      ('orvenyes', 'orvenyes'),
      ('paloznak', 'paloznak'),
      ('poroszlo', 'poroszlo'),
      ('revfulop', 'revfulop'),
      ('alsoors', 'alsoors'),
      ('foldvar', 'balatonfoldvar'),
      ('gardony', 'gardony'),
      ('siofoki', 'siofok'),
      ('szantod', 'szantod'),
      ('szarszo', 'balatonszarszo'),
      ('szepezd', 'balatonszepezd'),
      ('tihanyi', 'tihany'),
      ('velence', 'velence'),
      ('zamardi', 'zamardi'),
      ('almadi', 'balatonalmadi'),
      ('aszofo', 'aszofo'),
      ('boglar', 'balatonboglar'),
      ('csopak', 'csopak'),
      ('fonyod', 'fonyod'),
      ('kenese', 'balatonkenese'),
      ('siofok', 'siofok'),
      ('szemes', 'balatonszemes'),
      ('tihany', 'tihany'),
      ('agard', 'agard'),
      ('fured', 'balatonfured'),
      ('fuzfo', 'balatonfuzfo'),
      ('lelle', 'balatonlelle'),
      ('lovas', 'lovas'),
      ('oszod', 'balatonoszod'),
      ('zanka', 'zanka'),
      ('byc', 'balatonfured')
  ) AS a(alias, place_key)
  WHERE ' ' || public.normalize_place_text(value) || ' ' LIKE '% ' || a.alias || ' %'
  ORDER BY length(a.alias) DESC, a.alias COLLATE "C"
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.set_place_key()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'boats' THEN
    NEW.place_key := public.place_key_for(NEW.harbor);
  ELSE
    NEW.place_key := public.place_key_for(NEW.location);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS boats_set_place_key ON public.boats;
CREATE TRIGGER boats_set_place_key BEFORE INSERT OR UPDATE ON public.boats FOR EACH ROW EXECUTE FUNCTION public.set_place_key();
DROP TRIGGER IF EXISTS ads_set_place_key ON public.ads;
CREATE TRIGGER ads_set_place_key BEFORE INSERT OR UPDATE ON public.ads FOR EACH ROW EXECUTE FUNCTION public.set_place_key();
DROP TRIGGER IF EXISTS boat_events_set_place_key ON public.boat_events;
CREATE TRIGGER boat_events_set_place_key BEFORE INSERT OR UPDATE ON public.boat_events FOR EACH ROW EXECUTE FUNCTION public.set_place_key();

-- Egyszeri feltöltés.
ALTER TABLE public.boat_events DISABLE TRIGGER boat_events_log_saved;
ALTER TABLE public.boat_events DISABLE TRIGGER boat_events_set_updated_at;
ALTER TABLE public.ads DISABLE TRIGGER ads_mark_facts_changed;

UPDATE public.boats SET place_key = public.place_key_for(harbor) WHERE place_key IS DISTINCT FROM public.place_key_for(harbor);
UPDATE public.ads SET place_key = public.place_key_for(location) WHERE place_key IS DISTINCT FROM public.place_key_for(location);
UPDATE public.boat_events SET place_key = public.place_key_for(location) WHERE place_key IS DISTINCT FROM public.place_key_for(location);

ALTER TABLE public.boat_events ENABLE TRIGGER boat_events_log_saved;
ALTER TABLE public.boat_events ENABLE TRIGGER boat_events_set_updated_at;
ALTER TABLE public.ads ENABLE TRIGGER ads_mark_facts_changed;

COMMIT;
