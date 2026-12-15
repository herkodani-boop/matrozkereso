-- Éles mentés a rendrakás előtt (2026-12-15): a három érintett tábla másolata a mentes_elesites sémába.
-- Új táblákat hoz létre, a meglévőket nem módosítja. Másodszor futtatva hibát ad (nem ír felül).
begin;

create table mentes_elesites.users_20261215 as table public.users;
create table mentes_elesites.applications_20261215 as table public.applications;
create table mentes_elesites.ads_20261215 as table public.ads;

alter table mentes_elesites.users_20261215 enable row level security;
alter table mentes_elesites.applications_20261215 enable row level security;
alter table mentes_elesites.ads_20261215 enable row level security;

commit;

select 'users' as tabla, (select count(*) from public.users) as elo, (select count(*) from mentes_elesites.users_20261215) as mentett
union all select 'applications', (select count(*) from public.applications), (select count(*) from mentes_elesites.applications_20261215)
union all select 'ads', (select count(*) from public.ads), (select count(*) from mentes_elesites.ads_20261215);
