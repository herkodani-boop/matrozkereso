-- „Szólunk, ha lesz szabad hely”: a matróz feliratkozása a hozzá illő új hirdetésekre (lib/listing-alerts.ts).
-- A feltétel a Szabad helyek szűrőiből jön (posztok, mire szól); a szintet küldéskor a profilból vesszük.
-- Felvenni csak a szerver tud (app/api/listing-alerts), ott ellenőrizzük a fiókonkénti korlátot. A felhasználó a saját
-- sorait látja és törölheti. A fiók törlésekor a profillal együtt törlődnek.

create extension if not exists pgcrypto;

create table if not exists public.listing_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  -- Poszt-kulcsok (lib/crew-roles), rendezve; üres: bármely poszt.
  posts text[] not null default '{}',
  -- null: egy alkalomra és egész szezonra is.
  commitment text check (commitment is null or commitment in ('egy-verseny', 'szezon')),
  created_at timestamptz not null default now(),
  last_sent_at timestamptz,
  unique (user_id, posts, commitment)
);

-- Az egyedi feltétel a null commitmentet nem fogja meg, ezért külön.
create unique index if not exists listing_alerts_user_any_commitment_idx
  on public.listing_alerts (user_id, posts) where commitment is null;

create index if not exists listing_alerts_user_id_idx on public.listing_alerts (user_id);

alter table public.listing_alerts enable row level security;

drop policy if exists "listing_alerts_select_own" on public.listing_alerts;
create policy "listing_alerts_select_own" on public.listing_alerts
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "listing_alerts_delete_own" on public.listing_alerts;
create policy "listing_alerts_delete_own" on public.listing_alerts
  for delete to authenticated using (user_id = auth.uid());

revoke all on table public.listing_alerts from public, anon, authenticated;
grant select, delete on table public.listing_alerts to authenticated;
grant select, insert, update, delete on table public.listing_alerts to service_role;
