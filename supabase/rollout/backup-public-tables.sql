-- Mentés az élesítés előtt. Csak az éles (matrozkereso) projekten kell, közvetlenül a migrációk előtt.
--
-- A public séma minden táblájáról másolatot készít a mentes_elesites sémába, ugyanabban az adatbázisban.
-- Az ingyenes Supabase csomagon nincs automatikus mentés, ezért ez a biztonsági háló: ha egy migráció
-- után hiányzik vagy hibás egy adat, innen vissza lehet tölteni.
--
-- Mit nem ment: a bejelentkezési adatokat (auth séma) és a feltöltött képeket (storage). Ezeket a
-- migrációk nem módosítják. A projekt elvesztése ellen sem véd, mert ugyanabban az adatbázisban van.
--
-- A mentes_elesites séma nincs kitéve az API-nak, így a weboldalról és kívülről nem olvasható.
-- Egy-két hét után, ha minden rendben, töröld, mert a törölt fiókok adatai nem maradhatnak meg benne:
--   drop schema mentes_elesites cascade;
--
-- Futtatás: SQL Editor → az egész fájl beillesztése → Run. Az eredmény táblánként mutatja az élő és a
-- mentett sorok számát; az "egyezik" oszlop minden sorban true legyen. Másodszor futtatva hibát ad, hogy
-- a korábbi mentést ne írja felül.

do $$
declare
  t record;
  elo bigint;
  mentett bigint;
begin
  if exists (select 1 from pg_namespace where nspname = 'mentes_elesites') then
    raise exception 'A mentes_elesites séma már létezik, tehát egy korábbi mentés megvan. Új mentéshez előbb töröld: drop schema mentes_elesites cascade;';
  end if;

  create schema mentes_elesites;
  revoke all on schema mentes_elesites from public;

  create table mentes_elesites._ellenorzes (
    tabla text primary key,
    elo_sorok bigint not null,
    mentett_sorok bigint not null,
    mentve timestamptz not null default now()
  );

  for t in select tablename from pg_tables where schemaname = 'public' order by tablename loop
    execute format('create table mentes_elesites.%I as table public.%I', t.tablename, t.tablename);
    execute format('select count(*) from public.%I', t.tablename) into elo;
    execute format('select count(*) from mentes_elesites.%I', t.tablename) into mentett;
    insert into mentes_elesites._ellenorzes (tabla, elo_sorok, mentett_sorok) values (t.tablename, elo, mentett);
  end loop;
end $$;

select tabla, elo_sorok, mentett_sorok, elo_sorok = mentett_sorok as egyezik, mentve
from mentes_elesites._ellenorzes
order by tabla;
