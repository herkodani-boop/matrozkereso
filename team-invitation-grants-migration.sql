-- A csapatmeghívó függvényeit csak a szerver (service_role) hívhatja.
--
-- A weboldal szerveroldali végpontjai eddig is így hívták őket, ezért a régi (main) és az új (test) kóddal
-- is működik, és a kiadástól függetlenül, bármikor lefuttatható mindkét adatbázison. Adatot nem módosít,
-- és többször is futtatható.
--
-- Futtatás: SQL Editor → az egész fájl beillesztése → Run. Az eredmény két sora így nézzen ki:
-- latogato = false, bejelentkezett = false, szerver = true.

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as signature
    from pg_proc as p
    join pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('create_boat_team_invitation', 'accept_boat_team_invitation')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    execute format('grant execute on function %s to service_role', f.signature);
  end loop;
end $$;

select
  p.oid::regprocedure::text as fuggveny,
  has_function_privilege('anon', p.oid, 'execute') as latogato,
  has_function_privilege('authenticated', p.oid, 'execute') as bejelentkezett,
  has_function_privilege('service_role', p.oid, 'execute') as szerver
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('create_boat_team_invitation', 'accept_boat_team_invitation')
order by 1;
