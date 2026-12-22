-- Matrózkereső adatbázis-séma, készült: 2026-12-13 22:07 (a teszt DB-ból; az éles 2026-12-15 óta a created_at és a users/applications oszlopok tekintetében is ezt követi)
-- Üres Supabase projekten, egyben futtasd.
set check_function_bodies = false;

create extension if not exists citext with schema public;

create extension if not exists pg_stat_statements with schema extensions;

create extension if not exists pgcrypto with schema extensions;

create extension if not exists supabase_vault with schema vault;

create extension if not exists "uuid-ossp" with schema extensions;

create table if not exists public.ad_reports (
  id uuid default gen_random_uuid() not null,
  ad_id uuid not null,
  user_id uuid not null,
  report_type text not null,
  extra_text text,
  created_at timestamp with time zone default now() not null,
  evaluation_status text default 'pending'::text not null,
  is_deleted boolean default false not null,
  deleted_at timestamp with time zone
);

create table if not exists public.admin_users (
  user_id uuid not null,
  created_at timestamp with time zone default now() not null,
  display_name text,
  email_snapshot text
);

create table if not exists public.ads (
  id uuid default gen_random_uuid() not null,
  boat_id uuid not null,
  user_id uuid not null,
  event_id uuid,
  title text not null,
  date_text text,
  start_date date,
  end_date date,
  commitment text,
  location text,
  positions text[],
  experience_level text,
  captain_note text,
  max_applicants integer default 25,
  image_focus_x smallint default 50 not null,
  image_focus_y smallint default 50 not null,
  is_active boolean default true not null,
  is_deleted boolean default false not null,
  created_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  deletion_reason text,
  crew_needed integer,
  facts_changed_at timestamp with time zone,
  cancelled_at timestamp with time zone,
  place_key text
);

create table if not exists public.app_errors (
  id bigint generated always as identity not null,
  source text not null,
  message text not null,
  detail text,
  page_path text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.apple_signin_tokens (
  user_id uuid not null,
  client_id text not null,
  apple_sub text not null,
  refresh_token text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.applications (
  id uuid default gen_random_uuid() not null,
  ad_id uuid not null,
  user_id uuid not null,
  status text default 'pending'::text not null,
  message text,
  captain_contact_shared_at timestamp with time zone,
  captain_contact_name text,
  captain_contact_email text,
  captain_contact_phone text,
  created_at timestamp with time zone default now() not null,
  captain_notified_at timestamp with time zone,
  decided_at timestamp with time zone,
  known_facts jsonb
);

create table if not exists public.boat_event_attendees (
  id uuid default gen_random_uuid() not null,
  event_id uuid not null,
  user_id uuid not null,
  status text default 'confirmed'::text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.boat_events (
  id uuid default gen_random_uuid() not null,
  boat_id uuid not null,
  title text not null,
  type text not null,
  start_date date not null,
  end_date date,
  is_one_day boolean default false not null,
  location text not null,
  notes text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  is_deleted boolean default false not null,
  deleted_at timestamp with time zone,
  meeting_time time(0) without time zone,
  place_key text
);

create table if not exists public.boat_invite_links (
  id uuid default gen_random_uuid() not null,
  boat_id uuid not null,
  code text not null,
  created_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone default (now() + '30 days'::interval) not null,
  disabled_at timestamp with time zone
);

create table if not exists public.boat_join_requests (
  id uuid default gen_random_uuid() not null,
  boat_id uuid not null,
  user_id uuid not null,
  status text default 'pending'::text not null,
  created_at timestamp with time zone default now() not null,
  decided_at timestamp with time zone,
  captain_notified_at timestamp with time zone
);

create table if not exists public.boat_team_invitations (
  id uuid default gen_random_uuid() not null,
  boat_id uuid not null,
  inviter_id uuid not null,
  invitee_email citext not null,
  token uuid default gen_random_uuid() not null,
  status text default 'pending'::text not null,
  expires_at timestamp with time zone default (now() + '7 days'::interval) not null,
  invited_name text,
  created_at timestamp with time zone default now() not null,
  accepted_at timestamp with time zone,
  accepted_by_user_id uuid
);

create table if not exists public.boat_team_members (
  id uuid default gen_random_uuid() not null,
  boat_id uuid not null,
  user_id uuid,
  email citext not null,
  invited_by uuid not null,
  invited_at timestamp with time zone default now() not null,
  accepted_at timestamp with time zone,
  status text default 'invited'::text not null,
  display_name text,
  role text default 'Új tag'::text not null
);

create table if not exists public.boats (
  id uuid default gen_random_uuid() not null,
  name text not null,
  type text not null,
  harbor text not null,
  max_crew_size integer not null,
  team_type text not null,
  image_url text,
  user_id uuid not null,
  created_at timestamp with time zone default now(),
  original_image_url text,
  is_deleted boolean default false not null,
  deleted_at timestamp with time zone,
  place_key text
);

create table if not exists public.crew_notices (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  kind text not null,
  boat_name text,
  title text,
  event_date date,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.email_log (
  id bigint generated always as identity not null,
  user_id uuid,
  kind text not null,
  recipients integer not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.email_preferences (
  user_id uuid not null,
  daily_digest boolean default true not null,
  urgent boolean default true not null,
  updated_at timestamp with time zone default now() not null,
  push boolean default true not null
);

create table if not exists public.event_updates (
  id bigint generated always as identity not null,
  event_id uuid not null,
  boat_id uuid not null,
  boat_name text not null,
  kind text not null,
  snapshot jsonb not null,
  affected_ids uuid[] default '{}'::uuid[] not null,
  going_ids uuid[] default '{}'::uuid[] not null,
  created_at timestamp with time zone default now() not null,
  urgent_sent_at timestamp with time zone
);

create table if not exists public.event_withdrawals (
  id bigint generated always as identity not null,
  event_id uuid not null,
  user_id uuid not null,
  captain_knows boolean default false not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.job_runs (
  job text not null,
  run_on date not null,
  started_at timestamp with time zone default now() not null,
  finished_at timestamp with time zone,
  result jsonb
);

create table if not exists public.marketing_drafts (
  id bigint generated always as identity not null,
  kind text default 'post'::text not null,
  body text not null,
  suggested_at timestamp with time zone,
  image_hint text,
  image_url text,
  link text,
  listing_ids uuid[] default '{}'::uuid[] not null,
  check_note text,
  status text default 'vazlat'::text not null,
  fb_post_id text,
  publish_started_at timestamp with time zone,
  agent_log jsonb,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  decided_at timestamp with time zone,
  decided_by uuid
);

create table if not exists public.moderation_checks (
  id bigint generated always as identity not null,
  kind text not null,
  record_id text not null,
  owner_id uuid,
  content_hash text not null,
  verdict text not null,
  categories text[] default '{}'::text[] not null,
  reason text,
  excerpt text,
  action text default 'none'::text not null,
  status text default 'open'::text not null,
  created_at timestamp with time zone default now() not null,
  decided_at timestamp with time zone,
  decided_by uuid
);

create table if not exists public.push_devices (
  id bigint generated always as identity not null,
  user_id uuid not null,
  platform text not null,
  variant text not null,
  token text not null,
  created_at timestamp with time zone default now() not null,
  last_seen_at timestamp with time zone default now() not null
);

create table if not exists public.push_log (
  user_id uuid not null,
  key text not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.support_tickets (
  id bigint generated always as identity not null,
  feedback_id uuid not null,
  status text default 'new'::text not null,
  category text,
  urgent boolean default false not null,
  summary text,
  operator_note text,
  draft_reply text,
  sent_reply text,
  agent_log jsonb,
  attempts integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  drafted_at timestamp with time zone,
  decided_at timestamp with time zone,
  decided_by uuid
);

create table if not exists public.test_feedback (
  id uuid default gen_random_uuid() not null,
  message text not null,
  page_path text,
  user_id uuid,
  user_email text,
  user_agent text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.users (
  id uuid not null,
  email text,
  full_name text,
  phone text,
  birthdate date,
  role text,
  level text,
  avatar_url text,
  created_at timestamp with time zone default now() not null,
  is_email_confirmed boolean default false not null,
  is_deleted boolean default false not null,
  deleted_at timestamp with time zone,
  is_banned boolean default false not null,
  banned_at timestamp with time zone,
  notifications_seen_at timestamp with time zone
);

alter table public.ad_reports add constraint ad_reports_evaluation_status_check CHECK ((evaluation_status = ANY (ARRAY['pending'::text, 'valid'::text, 'invalid'::text])));

alter table public.ad_reports add constraint ad_reports_extra_text_check CHECK (((extra_text IS NULL) OR (char_length(extra_text) <= 1000)));

alter table public.ad_reports add constraint ad_reports_pkey PRIMARY KEY (id);

alter table public.ad_reports add constraint ad_reports_report_type_check CHECK ((report_type = ANY (ARRAY['boat_report'::text, 'user_report'::text, 'tragar'::text, 'spam'::text, 'csalas'::text, 'valotlan'::text, 'egyeb'::text])));

alter table public.admin_users add constraint admin_users_pkey PRIMARY KEY (user_id);

alter table public.ads add constraint ads_crew_needed_range CHECK (((crew_needed IS NULL) OR ((crew_needed >= 1) AND (crew_needed <= 30))));

alter table public.ads add constraint ads_deletion_reason_check CHECK ((deletion_reason = ANY (ARRAY['admin'::text, 'owner'::text, 'expired'::text])));

alter table public.ads add constraint ads_image_focus_x_check CHECK (((image_focus_x >= 0) AND (image_focus_x <= 100)));

alter table public.ads add constraint ads_image_focus_y_check CHECK (((image_focus_y >= 0) AND (image_focus_y <= 100)));

alter table public.ads add constraint ads_max_applicants_check CHECK (((max_applicants IS NULL) OR (max_applicants > 0)));

alter table public.ads add constraint ads_pkey PRIMARY KEY (id);

alter table public.app_errors add constraint app_errors_pkey PRIMARY KEY (id);

alter table public.app_errors add constraint app_errors_source_check CHECK ((source = ANY (ARRAY['server'::text, 'browser'::text])));

alter table public.apple_signin_tokens add constraint apple_signin_tokens_apple_sub_check CHECK (((char_length(apple_sub) >= 1) AND (char_length(apple_sub) <= 255)));

alter table public.apple_signin_tokens add constraint apple_signin_tokens_client_id_check CHECK ((client_id = ANY (ARRAY['com.matrozkereso.app'::text, 'com.matrozkereso.app.teszt'::text])));

alter table public.apple_signin_tokens add constraint apple_signin_tokens_pkey PRIMARY KEY (user_id);

alter table public.apple_signin_tokens add constraint apple_signin_tokens_refresh_token_check CHECK (((char_length(refresh_token) >= 1) AND (char_length(refresh_token) <= 4096)));

alter table public.applications add constraint applications_message_check CHECK (((message IS NULL) OR (char_length(message) <= 500)));

alter table public.applications add constraint applications_pkey PRIMARY KEY (id);

alter table public.applications add constraint applications_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text])));

alter table public.boat_event_attendees add constraint boat_event_attendees_event_id_user_id_key UNIQUE (event_id, user_id);

alter table public.boat_event_attendees add constraint boat_event_attendees_pkey PRIMARY KEY (id);

alter table public.boat_event_attendees add constraint boat_event_attendees_status_check CHECK ((status = ANY (ARRAY['confirmed'::text, 'pending'::text, 'declined'::text, 'unset'::text])));

alter table public.boat_events add constraint boat_events_check CHECK (((NOT is_one_day) OR (end_date IS NULL) OR (end_date = start_date)));

alter table public.boat_events add constraint boat_events_location_check CHECK ((char_length(location) > 0));

alter table public.boat_events add constraint boat_events_pkey PRIMARY KEY (id);

alter table public.boat_events add constraint boat_events_title_check CHECK ((char_length(title) > 0));

alter table public.boat_events add constraint boat_events_type_check CHECK ((type = ANY (ARRAY['Verseny'::text, 'Edzés'::text, 'Egyéb'::text])));

alter table public.boat_invite_links add constraint boat_invite_links_code_check CHECK ((char_length(code) >= 10));

alter table public.boat_invite_links add constraint boat_invite_links_code_key UNIQUE (code);

alter table public.boat_invite_links add constraint boat_invite_links_pkey PRIMARY KEY (id);

alter table public.boat_join_requests add constraint boat_join_requests_boat_id_user_id_key UNIQUE (boat_id, user_id);

alter table public.boat_join_requests add constraint boat_join_requests_pkey PRIMARY KEY (id);

alter table public.boat_join_requests add constraint boat_join_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])));

alter table public.boat_team_invitations add constraint boat_team_invitations_invitee_email_check CHECK ((char_length((invitee_email)::text) > 0));

alter table public.boat_team_invitations add constraint boat_team_invitations_pkey PRIMARY KEY (id);

alter table public.boat_team_invitations add constraint boat_team_invitations_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'expired'::text, 'cancelled'::text])));

alter table public.boat_team_invitations add constraint boat_team_invitations_token_key UNIQUE (token);

alter table public.boat_team_members add constraint boat_team_members_boat_id_email_key UNIQUE (boat_id, email);

alter table public.boat_team_members add constraint boat_team_members_boat_id_user_id_key UNIQUE (boat_id, user_id);

alter table public.boat_team_members add constraint boat_team_members_check CHECK (((status <> 'active'::text) OR (user_id IS NOT NULL)));

alter table public.boat_team_members add constraint boat_team_members_email_check CHECK ((char_length((email)::text) > 0));

alter table public.boat_team_members add constraint boat_team_members_pkey PRIMARY KEY (id);

alter table public.boat_team_members add constraint boat_team_members_status_check CHECK ((status = ANY (ARRAY['invited'::text, 'active'::text, 'removed'::text])));

alter table public.boats add constraint boats_pkey PRIMARY KEY (id);

alter table public.crew_notices add constraint crew_notices_kind_check CHECK ((kind = ANY (ARRAY['event-cancelled'::text, 'team-removed'::text, 'member-left'::text, 'team-approved'::text, 'join-rejected'::text])));

alter table public.crew_notices add constraint crew_notices_pkey PRIMARY KEY (id);

alter table public.email_log add constraint email_log_pkey PRIMARY KEY (id);

alter table public.email_log add constraint email_log_recipients_check CHECK ((recipients > 0));

alter table public.email_preferences add constraint email_preferences_pkey PRIMARY KEY (user_id);

alter table public.push_devices add constraint push_devices_platform_check CHECK ((platform = ANY (ARRAY['android'::text, 'ios'::text])));

alter table public.push_devices add constraint push_devices_variant_check CHECK ((variant = ANY (ARRAY['eles'::text, 'teszt'::text])));

alter table public.push_devices add constraint push_devices_token_check CHECK (((char_length(token) >= 20) AND (char_length(token) <= 4096)));

alter table public.push_devices add constraint push_devices_pkey PRIMARY KEY (id);

alter table public.push_devices add constraint push_devices_token_key UNIQUE (token);

alter table public.push_log add constraint push_log_key_check CHECK ((char_length(key) <= 200));

alter table public.push_log add constraint push_log_pkey PRIMARY KEY (user_id, key);

create index if not exists push_devices_user_idx on public.push_devices using btree (user_id);

create index if not exists push_log_created_idx on public.push_log using btree (created_at);

alter table public.event_updates add constraint event_updates_kind_check CHECK ((kind = ANY (ARRAY['new'::text, 'changed'::text, 'cancelled'::text])));

alter table public.event_updates add constraint event_updates_pkey PRIMARY KEY (id);

alter table public.event_withdrawals add constraint event_withdrawals_event_id_user_id_key UNIQUE (event_id, user_id);

alter table public.event_withdrawals add constraint event_withdrawals_pkey PRIMARY KEY (id);

alter table public.job_runs add constraint job_runs_pkey PRIMARY KEY (job, run_on);

alter table public.marketing_drafts add constraint marketing_drafts_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 5000)));

alter table public.marketing_drafts add constraint marketing_drafts_kind_check CHECK ((kind = ANY (ARRAY['post'::text, 'reel'::text])));

alter table public.marketing_drafts add constraint marketing_drafts_pkey PRIMARY KEY (id);

alter table public.marketing_drafts add constraint marketing_drafts_status_check CHECK ((status = ANY (ARRAY['vazlat'::text, 'elvetve'::text, 'kiteve'::text])));

alter table public.moderation_checks add constraint moderation_checks_action_check CHECK ((action = ANY (ARRAY['none'::text, 'held'::text, 'image_removed'::text])));

alter table public.moderation_checks add constraint moderation_checks_kind_check CHECK ((kind = ANY (ARRAY['listing'::text, 'boat'::text, 'event'::text, 'profile'::text, 'boat_image'::text, 'avatar'::text])));

alter table public.moderation_checks add constraint moderation_checks_kind_record_id_content_hash_key UNIQUE (kind, record_id, content_hash);

alter table public.moderation_checks add constraint moderation_checks_pkey PRIMARY KEY (id);

alter table public.moderation_checks add constraint moderation_checks_status_check CHECK ((status = ANY (ARRAY['open'::text, 'approved'::text, 'removed'::text])));

alter table public.moderation_checks add constraint moderation_checks_verdict_check CHECK ((verdict = ANY (ARRAY['ok'::text, 'flagged'::text])));

alter table public.support_tickets add constraint support_tickets_category_check CHECK ((category = ANY (ARRAY['hiba'::text, 'kerdes'::text, 'otlet'::text, 'dicseret'::text, 'spam'::text, 'egyeb'::text])));

alter table public.support_tickets add constraint support_tickets_feedback_id_key UNIQUE (feedback_id);

alter table public.support_tickets add constraint support_tickets_pkey PRIMARY KEY (id);

alter table public.support_tickets add constraint support_tickets_status_check CHECK ((status = ANY (ARRAY['new'::text, 'draft'::text, 'sent'::text, 'closed'::text])));

alter table public.test_feedback add constraint test_feedback_pkey PRIMARY KEY (id);

alter table public.users add constraint users_level_check CHECK (((level IS NULL) OR (level = ANY (ARRAY['kezdo'::text, 'halado'::text, 'profi'::text]))));

alter table public.users add constraint users_pkey PRIMARY KEY (id);

CREATE INDEX ad_reports_ad_evaluation_status_idx ON public.ad_reports USING btree (ad_id, evaluation_status);

CREATE INDEX ad_reports_ad_id_idx ON public.ad_reports USING btree (ad_id);

CREATE UNIQUE INDEX ad_reports_one_per_user_per_ad_idx ON public.ad_reports USING btree (ad_id, user_id);

CREATE INDEX ad_reports_user_evaluation_status_idx ON public.ad_reports USING btree (user_id, evaluation_status);

CREATE INDEX ad_reports_user_id_idx ON public.ad_reports USING btree (user_id);

CREATE INDEX ads_boat_id_idx ON public.ads USING btree (boat_id);

CREATE INDEX ads_event_id_idx ON public.ads USING btree (event_id);

CREATE INDEX ads_facts_changed_idx ON public.ads USING btree (facts_changed_at) WHERE (facts_changed_at IS NOT NULL);

CREATE INDEX ads_user_deletion_reason_idx ON public.ads USING btree (user_id, deletion_reason);

CREATE INDEX ads_user_id_idx ON public.ads USING btree (user_id);

CREATE INDEX app_errors_created_idx ON public.app_errors USING btree (created_at);

CREATE INDEX applications_ad_id_idx ON public.applications USING btree (ad_id);

CREATE UNIQUE INDEX applications_one_per_user_per_ad_idx ON public.applications USING btree (ad_id, user_id);

CREATE INDEX applications_user_id_idx ON public.applications USING btree (user_id);

CREATE INDEX boat_event_attendees_event_id_idx ON public.boat_event_attendees USING btree (event_id);

CREATE INDEX boat_event_attendees_user_id_idx ON public.boat_event_attendees USING btree (user_id);

CREATE INDEX boat_events_boat_id_idx ON public.boat_events USING btree (boat_id);

CREATE INDEX boat_events_start_date_idx ON public.boat_events USING btree (start_date);

CREATE UNIQUE INDEX boat_invite_links_one_live_idx ON public.boat_invite_links USING btree (boat_id) WHERE (disabled_at IS NULL);

CREATE INDEX boat_join_requests_pending_idx ON public.boat_join_requests USING btree (boat_id, created_at) WHERE (status = 'pending'::text);

CREATE INDEX boat_team_invitations_boat_id_idx ON public.boat_team_invitations USING btree (boat_id);

CREATE INDEX boat_team_invitations_invitee_email_idx ON public.boat_team_invitations USING btree (invitee_email);

CREATE UNIQUE INDEX boat_team_invitations_pending_unique_idx ON public.boat_team_invitations USING btree (boat_id, invitee_email) WHERE (status = 'pending'::text);

CREATE INDEX boat_team_invitations_status_idx ON public.boat_team_invitations USING btree (status);

CREATE INDEX boat_team_members_boat_id_idx ON public.boat_team_members USING btree (boat_id);

CREATE INDEX boat_team_members_email_idx ON public.boat_team_members USING btree (email);

CREATE INDEX boat_team_members_user_id_idx ON public.boat_team_members USING btree (user_id);

CREATE INDEX boats_user_id_idx ON public.boats USING btree (user_id);

CREATE INDEX crew_notices_user_created_idx ON public.crew_notices USING btree (user_id, created_at DESC);

CREATE INDEX email_log_created_idx ON public.email_log USING btree (created_at);

CREATE INDEX email_log_user_created_idx ON public.email_log USING btree (user_id, created_at DESC);

CREATE INDEX event_updates_boat_created_idx ON public.event_updates USING btree (boat_id, created_at);

CREATE INDEX event_updates_created_idx ON public.event_updates USING btree (created_at);

CREATE INDEX idx_ads_is_active ON public.ads USING btree (is_active);

CREATE INDEX idx_users_role ON public.users USING btree (role);

CREATE INDEX marketing_drafts_status_created_idx ON public.marketing_drafts USING btree (status, created_at DESC);

CREATE INDEX moderation_checks_open_idx ON public.moderation_checks USING btree (verdict, status, created_at DESC);

CREATE INDEX support_tickets_status_created_idx ON public.support_tickets USING btree (status, created_at DESC);

CREATE INDEX test_feedback_created_at_idx ON public.test_feedback USING btree (created_at DESC);

CREATE INDEX test_feedback_user_id_idx ON public.test_feedback USING btree (user_id);

alter table public.ad_reports add constraint ad_reports_ad_id_fkey FOREIGN KEY (ad_id) REFERENCES ads(id) ON DELETE CASCADE;

alter table public.ad_reports add constraint ad_reports_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.admin_users add constraint admin_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.ads add constraint ads_boat_id_fkey FOREIGN KEY (boat_id) REFERENCES boats(id) ON DELETE CASCADE;

alter table public.ads add constraint ads_event_id_fkey FOREIGN KEY (event_id) REFERENCES boat_events(id) ON DELETE SET NULL;

alter table public.ads add constraint ads_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

alter table public.apple_signin_tokens add constraint apple_signin_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.applications add constraint applications_ad_id_fkey FOREIGN KEY (ad_id) REFERENCES ads(id) ON DELETE CASCADE;

alter table public.applications add constraint applications_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

alter table public.boat_event_attendees add constraint boat_event_attendees_event_id_fkey FOREIGN KEY (event_id) REFERENCES boat_events(id) ON DELETE CASCADE;

alter table public.boat_event_attendees add constraint boat_event_attendees_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

alter table public.boat_events add constraint boat_events_boat_id_fkey FOREIGN KEY (boat_id) REFERENCES boats(id) ON DELETE CASCADE;

alter table public.boat_invite_links add constraint boat_invite_links_boat_id_fkey FOREIGN KEY (boat_id) REFERENCES boats(id) ON DELETE CASCADE;

alter table public.boat_join_requests add constraint boat_join_requests_boat_id_fkey FOREIGN KEY (boat_id) REFERENCES boats(id) ON DELETE CASCADE;

alter table public.boat_join_requests add constraint boat_join_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

alter table public.boat_team_invitations add constraint boat_team_invitations_accepted_by_user_id_fkey FOREIGN KEY (accepted_by_user_id) REFERENCES users(id) ON DELETE SET NULL;

alter table public.boat_team_invitations add constraint boat_team_invitations_boat_id_fkey FOREIGN KEY (boat_id) REFERENCES boats(id) ON DELETE CASCADE;

alter table public.boat_team_invitations add constraint boat_team_invitations_inviter_id_fkey FOREIGN KEY (inviter_id) REFERENCES users(id) ON DELETE CASCADE;

alter table public.boat_team_members add constraint boat_team_members_boat_id_fkey FOREIGN KEY (boat_id) REFERENCES boats(id) ON DELETE CASCADE;

alter table public.boat_team_members add constraint boat_team_members_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE CASCADE;

alter table public.boat_team_members add constraint boat_team_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

alter table public.boats add constraint boats_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

alter table public.crew_notices add constraint crew_notices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.email_log add constraint email_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.email_preferences add constraint email_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.push_devices add constraint push_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.push_log add constraint push_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.event_withdrawals add constraint event_withdrawals_event_id_fkey FOREIGN KEY (event_id) REFERENCES boat_events(id) ON DELETE CASCADE;

alter table public.marketing_drafts add constraint marketing_drafts_decided_by_fkey FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL;

alter table public.moderation_checks add constraint moderation_checks_decided_by_fkey FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL;

alter table public.moderation_checks add constraint moderation_checks_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.support_tickets add constraint support_tickets_decided_by_fkey FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL;

alter table public.support_tickets add constraint support_tickets_feedback_id_fkey FOREIGN KEY (feedback_id) REFERENCES test_feedback(id) ON DELETE CASCADE;

alter table public.users add constraint users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION public.accept_boat_team_invitation(p_token uuid, p_user_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare
  invitation_record public.boat_team_invitations%rowtype;
  member_record public.boat_team_members%rowtype;
  joined_user_name text;
begin
  select * into invitation_record
  from public.boat_team_invitations
  where token = p_token
  for update;

  if not found then
    raise exception 'A meghívás nem létezik vagy lejárt.' using errcode = 'P0001';
  end if;

  if invitation_record.status <> 'pending' then
    raise exception 'A meghívás már feldolgozásra került.' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.boat_team_members
    where boat_id = invitation_record.boat_id
      and email = invitation_record.invitee_email
      and status = 'removed'
  ) then
    update public.boat_team_invitations set status = 'cancelled' where id = invitation_record.id;
    raise exception 'A meghívás törölve lett, ezért nem fogadható el.' using errcode = 'P0001';
  end if;

  if invitation_record.expires_at < now() then
    update public.boat_team_invitations set status = 'expired' where id = invitation_record.id;
    raise exception 'A meghívás lejárt.' using errcode = 'P0001';
  end if;

  select full_name into joined_user_name from public.users where id = p_user_id;

  if joined_user_name is null or btrim(joined_user_name) = '' then
    joined_user_name := 'Új csapattag';
  end if;

  with keep_latest as (
    select id from public.boat_team_members
    where boat_id = invitation_record.boat_id and user_id = p_user_id
    order by accepted_at desc nulls last, invited_at desc
    limit 1
  )
  delete from public.boat_team_members
  where boat_id = invitation_record.boat_id
    and user_id = p_user_id
    and id not in (select id from keep_latest);

  update public.boat_team_members
  set user_id = p_user_id,
      email = invitation_record.invitee_email,
      status = 'active',
      display_name = joined_user_name,
      accepted_at = now(),
      invited_by = coalesce(invited_by, invitation_record.inviter_id),
      role = 'Csapattag'
  where boat_id = invitation_record.boat_id
    and user_id = p_user_id
  returning * into member_record;

  if member_record.id is null then
    update public.boat_team_members
    set user_id = p_user_id,
        status = 'active',
        display_name = joined_user_name,
        accepted_at = now(),
        invited_by = coalesce(invited_by, invitation_record.inviter_id),
        role = 'Csapattag'
    where boat_id = invitation_record.boat_id
      and email = invitation_record.invitee_email
    returning * into member_record;
  end if;

  if member_record.id is null then
    insert into public.boat_team_members (
      boat_id, user_id, email, invited_by, status, display_name, accepted_at, role
    )
    values (
      invitation_record.boat_id, p_user_id, invitation_record.invitee_email,
      invitation_record.inviter_id, 'active', joined_user_name, now(), 'Csapattag'
    )
    returning * into member_record;
  end if;

  update public.boat_team_invitations
  set status = 'accepted', accepted_at = now(), accepted_by_user_id = p_user_id
  where id = invitation_record.id;

  return member_record.id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.add_event_owner_as_attendee()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.boat_event_attendees (event_id, user_id, status)
  select new.id, boat.user_id, 'confirmed'
  from public.boats as boat
  where boat.id = new.boat_id
    and boat.user_id = auth.uid()
  on conflict (event_id, user_id) do nothing;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_restore_user(p_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  deleted_on timestamptz;
  restored_boat_ids uuid[];
BEGIN
  SELECT profile.deleted_at
  INTO deleted_on
  FROM public.users AS profile
  WHERE profile.id = p_user_id AND profile.is_deleted IS TRUE
  FOR UPDATE;

  IF NOT FOUND OR deleted_on IS NULL THEN
    RETURN false;
  END IF;

  SELECT coalesce(array_agg(boat.id), ARRAY[]::uuid[])
  INTO restored_boat_ids
  FROM public.boats AS boat
  WHERE boat.user_id = p_user_id
    AND boat.is_deleted IS TRUE
    AND boat.deleted_at = deleted_on;

  UPDATE public.users
  SET is_deleted = false, deleted_at = NULL, is_banned = false, banned_at = NULL
  WHERE id = p_user_id AND is_deleted IS TRUE;

  UPDATE public.boats
  SET is_deleted = false, deleted_at = NULL
  WHERE id = ANY(restored_boat_ids);

  UPDATE public.ads
  SET is_deleted = false, deleted_at = NULL, deletion_reason = NULL
  WHERE is_deleted IS TRUE
    AND deleted_at = deleted_on
    AND (user_id = p_user_id OR boat_id = ANY(restored_boat_ids));

  UPDATE public.boat_events
  SET is_deleted = false, deleted_at = NULL
  WHERE boat_id = ANY(restored_boat_ids)
    AND is_deleted IS TRUE
    AND deleted_at = deleted_on;

  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_review_ad_report(p_report_id uuid, p_decision text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  target_ad_id uuid;
BEGIN
  IF p_decision NOT IN ('valid', 'invalid') THEN
    RAISE EXCEPTION 'Érvénytelen bejelentésdöntés.'
      USING ERRCODE = '22023';
  END IF;

  SELECT ad_id
  INTO target_ad_id
  FROM public.ad_reports
  WHERE id = p_report_id AND is_deleted IS FALSE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.ads
  WHERE id = target_ad_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.ad_reports
  WHERE id = p_report_id AND ad_id = target_ad_id AND is_deleted IS FALSE
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF p_decision = 'valid' THEN
    UPDATE public.ads
    SET is_deleted = true, deleted_at = now(), deletion_reason = 'admin'
    WHERE id = target_ad_id AND is_deleted IS FALSE;

    UPDATE public.ad_reports
    SET is_deleted = true,
        deleted_at = now(),
        evaluation_status = CASE WHEN id = p_report_id THEN 'valid' ELSE evaluation_status END
    WHERE ad_id = target_ad_id AND is_deleted IS FALSE;
  ELSE
    UPDATE public.ad_reports
    SET is_deleted = true, deleted_at = now(), evaluation_status = 'invalid'
    WHERE id = p_report_id AND is_deleted IS FALSE;
  END IF;

  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_soft_delete_boat(p_boat_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  changed_count integer;
  deleted_on timestamptz := now();
BEGIN
  UPDATE public.boats
  SET is_deleted = true, deleted_at = deleted_on
  WHERE id = p_boat_id AND is_deleted IS FALSE;
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  IF changed_count = 0 THEN
    RETURN false;
  END IF;

  UPDATE public.ads
  SET is_deleted = true, deleted_at = deleted_on, deletion_reason = 'admin'
  WHERE boat_id = p_boat_id AND is_deleted IS FALSE;

  UPDATE public.boat_events
  SET is_deleted = true, deleted_at = deleted_on
  WHERE boat_id = p_boat_id AND is_deleted IS FALSE;

  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_soft_delete_user(p_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  owned_boat_ids uuid[];
  deleted_on timestamptz := now();
BEGIN
  SELECT coalesce(array_agg(id), ARRAY[]::uuid[])
  INTO owned_boat_ids
  FROM public.boats
  WHERE user_id = p_user_id AND is_deleted IS FALSE;

  UPDATE public.users
  SET is_deleted = true, deleted_at = deleted_on, is_banned = true, banned_at = deleted_on
  WHERE id = p_user_id AND is_deleted IS FALSE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  DELETE FROM public.admin_users
  WHERE user_id = p_user_id;

  UPDATE public.boats
  SET is_deleted = true, deleted_at = deleted_on
  WHERE user_id = p_user_id AND is_deleted IS FALSE;

  UPDATE public.ads
  SET is_deleted = true, deleted_at = deleted_on, deletion_reason = 'admin'
  WHERE (user_id = p_user_id OR boat_id = ANY(owned_boat_ids))
    AND is_deleted IS FALSE;

  UPDATE public.boat_events
  SET is_deleted = true, deleted_at = deleted_on
  WHERE boat_id = ANY(owned_boat_ids) AND is_deleted IS FALSE;

  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_user_listing_report_metrics()
 RETURNS TABLE(user_id uuid, admin_deleted_listings bigint, valid_reports_received bigint, pending_reports_received bigint, invalid_reports_sent bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    profile.id,
    (
      SELECT count(*)::bigint
      FROM public.ads AS listing
      WHERE listing.user_id = profile.id
        AND listing.deletion_reason = 'admin'
    ),
    (
      SELECT count(*)::bigint
      FROM public.ad_reports AS report
      JOIN public.ads AS listing ON listing.id = report.ad_id
      WHERE listing.user_id = profile.id
        AND report.evaluation_status = 'valid'
    ),
    (
      SELECT count(*)::bigint
      FROM public.ad_reports AS report
      JOIN public.ads AS listing ON listing.id = report.ad_id
      WHERE listing.user_id = profile.id
        AND report.evaluation_status = 'pending'
    ),
    (
      SELECT count(*)::bigint
      FROM public.ad_reports AS report
      WHERE report.user_id = profile.id
        AND report.evaluation_status = 'invalid'
    )
  FROM public.users AS profile;
$function$;

CREATE OR REPLACE FUNCTION public.approve_boat_join_request(p_request_id uuid, p_captain_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  request public.boat_join_requests%ROWTYPE;
  owner_id uuid;
  boat_label text;
  account_email text;
  person_name text;
  existing_id uuid;
BEGIN
  SELECT * INTO request
  FROM public.boat_join_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A kérés nem található.' USING ERRCODE = 'P0002';
  END IF;

  SELECT boat.user_id, boat.name INTO owner_id, boat_label
  FROM public.boats AS boat
  WHERE boat.id = request.boat_id;

  IF owner_id IS DISTINCT FROM p_captain_id THEN
    RAISE EXCEPTION 'Csak a hajó kapitánya dönthet a kérésről.' USING ERRCODE = '42501';
  END IF;

  IF request.status <> 'pending' THEN
    RAISE EXCEPTION 'Erről a kérésről már döntöttél.' USING ERRCODE = 'P0001';
  END IF;

  SELECT lower(btrim(account.email)) INTO account_email
  FROM auth.users AS account
  WHERE account.id = request.user_id;

  IF account_email IS NULL OR account_email = '' THEN
    RAISE EXCEPTION 'A fiókhoz nem tartozik e-mail-cím.' USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(NULLIF(btrim(profile.full_name), ''), 'Új csapattag') INTO person_name
  FROM public.users AS profile
  WHERE profile.id = request.user_id;

  -- Ugyanahhoz az emberhez két sor is tartozhat: egy korábbi tagság és egy e-mailes meghívó.
  SELECT member.id INTO existing_id
  FROM public.boat_team_members AS member
  WHERE member.boat_id = request.boat_id AND member.user_id = request.user_id;

  IF existing_id IS NOT NULL THEN
    DELETE FROM public.boat_team_members AS member
    WHERE member.boat_id = request.boat_id
      AND member.id <> existing_id
      AND lower(member.email::text) = account_email;
  ELSE
    SELECT member.id INTO existing_id
    FROM public.boat_team_members AS member
    WHERE member.boat_id = request.boat_id AND lower(member.email::text) = account_email;
  END IF;

  IF existing_id IS NOT NULL THEN
    UPDATE public.boat_team_members
    SET user_id = request.user_id,
        email = account_email,
        status = 'active',
        display_name = person_name,
        accepted_at = now(),
        role = 'Csapattag'
    WHERE id = existing_id;
  ELSE
    INSERT INTO public.boat_team_members (boat_id, user_id, email, invited_by, status, display_name, accepted_at, role)
    VALUES (request.boat_id, request.user_id, account_email, p_captain_id, 'active', person_name, now(), 'Csapattag')
    RETURNING id INTO existing_id;
  END IF;

  UPDATE public.boat_team_invitations
  SET status = 'accepted', accepted_at = now(), accepted_by_user_id = request.user_id
  WHERE boat_id = request.boat_id
    AND lower(invitee_email::text) = account_email
    AND status = 'pending';

  UPDATE public.boat_join_requests
  SET status = 'approved', decided_at = now()
  WHERE id = request.id;

  INSERT INTO public.crew_notices (user_id, kind, boat_name)
  VALUES (request.user_id, 'team-approved', boat_label);

  RETURN existing_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.can_manage_event(p_event_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.boat_events AS event
    WHERE event.id = p_event_id
      AND (
        public.owns_boat(event.boat_id)
        OR public.is_active_boat_team_member(event.boat_id)
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.create_boat_team_invitation(p_boat_id uuid, p_inviter_id uuid, p_invitee_email text, p_invited_name text DEFAULT NULL::text, p_expires_in_days integer DEFAULT 7)
 RETURNS boat_team_invitations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare
  normalized_email text;
  invite_record public.boat_team_invitations;
begin
  normalized_email := lower(trim(p_invitee_email));

  select * into invite_record
  from public.boat_team_invitations
  where boat_id = p_boat_id and invitee_email = normalized_email
  order by created_at desc
  limit 1;

  if invite_record.id is null or invite_record.status in ('accepted', 'expired', 'cancelled') then
    insert into public.boat_team_invitations (
      boat_id, inviter_id, invitee_email, invited_name, status, expires_at
    )
    values (
      p_boat_id, p_inviter_id, normalized_email, p_invited_name, 'pending',
      now() + (p_expires_in_days || ' days')::interval
    )
    returning * into invite_record;
  else
    update public.boat_team_invitations
    set inviter_id = p_inviter_id,
        invited_name = p_invited_name,
        status = 'pending',
        expires_at = now() + (p_expires_in_days || ' days')::interval,
        created_at = now()
    where id = invite_record.id
    returning * into invite_record;
  end if;

  insert into public.boat_team_members (
    boat_id, user_id, email, invited_by, status, display_name, role
  )
  values (
    p_boat_id, null, normalized_email, p_inviter_id, 'invited',
    coalesce(p_invited_name, null), 'Meghívott'
  )
  on conflict (boat_id, email)
  do update set
    invited_by = excluded.invited_by,
    display_name = coalesce(public.boat_team_members.display_name, excluded.display_name),
    status = case when public.boat_team_members.status = 'active' then 'active' else 'invited' end,
    role = case when public.boat_team_members.status = 'active' then 'Csapattag' else 'Meghívott' end;

  return invite_record;
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_application_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  listing_limit integer;
  active_count integer;
begin
  select listing.max_applicants
  into listing_limit
  from public.ads as listing
  where listing.id = new.ad_id
  for update;

  if listing_limit is null then
    return new;
  end if;

  select count(*)
  into active_count
  from public.applications as application
  where application.ad_id = new.ad_id
    and application.status <> 'rejected';

  if active_count >= listing_limit then
    raise exception 'Erre a hirdetésre betelt a jelentkezők maximális száma.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_team_member_removed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  DELETE FROM public.boat_event_attendees AS attendee
  USING public.boat_events AS event
  WHERE attendee.event_id = event.id
    AND attendee.user_id = NEW.user_id
    AND event.boat_id = NEW.boat_id
    AND COALESCE(event.end_date, event.start_date) >= current_date;

  IF auth.uid() IS DISTINCT FROM NEW.user_id THEN
    INSERT INTO public.crew_notices (user_id, kind, boat_name)
    SELECT NEW.user_id, 'team-removed', boat.name
    FROM public.boats AS boat
    WHERE boat.id = NEW.boat_id;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_active_boat_team_member(p_boat_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.boat_team_members AS member
    WHERE member.boat_id = p_boat_id
      AND member.user_id = (SELECT auth.uid())
      AND member.status = 'active'
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_active_user()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT NOT EXISTS (
    SELECT 1
    FROM public.users AS profile
    WHERE profile.id = (SELECT auth.uid())
      AND (profile.is_banned IS TRUE OR profile.is_deleted IS TRUE)
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users AS admin
    WHERE admin.user_id = (SELECT auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_applicant_to_owned_ad(p_profile_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.applications AS application
    JOIN public.ads AS listing ON listing.id = application.ad_id
    WHERE application.user_id = p_profile_user_id
      AND application.status = 'accepted'
      AND listing.user_id = (SELECT auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_event_attendee(p_event_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.boat_event_attendees AS attendee
    WHERE attendee.event_id = p_event_id
      AND attendee.user_id = (SELECT auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_member_of_owned_boat(p_profile_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.boat_team_members AS member
    WHERE member.user_id = p_profile_user_id
      AND member.status = 'active'
      AND public.owns_boat(member.boat_id)
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_public_boat(p_boat_id uuid, p_owner_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.boats AS boat
    WHERE boat.id = p_boat_id
      AND COALESCE(boat.is_deleted, false) IS FALSE
  )
  AND NOT EXISTS (
    SELECT 1
    FROM public.users AS owner
    WHERE owner.id = p_owner_id
      AND (owner.is_banned IS TRUE OR owner.is_deleted IS TRUE)
  );
$function$;

CREATE OR REPLACE FUNCTION public.leave_boat_team(target_boat_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me uuid := auth.uid();
  owner_id uuid;
  boat_label text;
  member_name text;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Ehhez be kell jelentkezni.' USING ERRCODE = '28000';
  END IF;

  UPDATE public.boat_team_members
  SET status = 'removed'
  WHERE boat_id = target_boat_id AND user_id = me AND status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nem vagy aktív tagja ennek a csapatnak.' USING ERRCODE = 'P0002';
  END IF;

  SELECT boat.user_id, boat.name INTO owner_id, boat_label
  FROM public.boats AS boat
  WHERE boat.id = target_boat_id;

  SELECT NULLIF(BTRIM(profile.full_name), '') INTO member_name
  FROM public.users AS profile
  WHERE profile.id = me;

  -- A kapitány értesítése: a title oszlop itt a kilépett tag neve.
  IF owner_id IS NOT NULL AND owner_id <> me THEN
    INSERT INTO public.crew_notices (user_id, kind, boat_name, title)
    VALUES (owner_id, 'member-left', boat_label, COALESCE(member_name, 'Egy csapattag'));
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.log_event_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  source public.boat_events%ROWTYPE;
  last_day date;
  update_kind text;
  owner_id uuid;
  boat_label text;
  affected uuid[] := '{}';
  going uuid[] := '{}';
BEGIN
  IF TG_OP = 'INSERT' THEN
    update_kind := 'new';
    source := NEW;
    last_day := COALESCE(NEW.end_date, NEW.start_date);
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.is_deleted
      OR (NEW.title, NEW.start_date, NEW.end_date, NEW.meeting_time, NEW.location)
        IS NOT DISTINCT FROM (OLD.title, OLD.start_date, OLD.end_date, OLD.meeting_time, OLD.location) THEN
      RETURN NEW;
    END IF;
    update_kind := 'changed';
    source := OLD;
    last_day := GREATEST(COALESCE(OLD.end_date, OLD.start_date), COALESCE(NEW.end_date, NEW.start_date));
  ELSE
    update_kind := 'cancelled';
    source := OLD;
    last_day := COALESCE(OLD.end_date, OLD.start_date);
  END IF;

  -- Elmúlt eseményről nem szólunk.
  IF last_day < current_date THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT boat.user_id, boat.name INTO owner_id, boat_label
  FROM public.boats AS boat
  WHERE boat.id = source.boat_id;

  IF TG_OP = 'DELETE' THEN
    SELECT
      COALESCE(array_agg(person.user_id), '{}'),
      COALESCE(array_agg(person.user_id) FILTER (WHERE answer.status = 'confirmed'), '{}')
    INTO affected, going
    FROM (
      SELECT member.user_id
      FROM public.boat_team_members AS member
      WHERE member.boat_id = OLD.boat_id AND member.status = 'active' AND member.user_id IS NOT NULL
      UNION
      SELECT attendee.user_id
      FROM public.boat_event_attendees AS attendee
      WHERE attendee.event_id = OLD.id
    ) AS person
    LEFT JOIN public.boat_event_attendees AS answer
      ON answer.event_id = OLD.id AND answer.user_id = person.user_id
    WHERE person.user_id IS DISTINCT FROM owner_id
      AND answer.status IS DISTINCT FROM 'declined';
  END IF;

  INSERT INTO public.event_updates (event_id, boat_id, boat_name, kind, snapshot, affected_ids, going_ids)
  VALUES (
    source.id,
    source.boat_id,
    COALESCE(NULLIF(btrim(boat_label), ''), 'Hajó'),
    update_kind,
    jsonb_build_object(
      'title', source.title,
      'type', source.type,
      'start_date', source.start_date,
      'end_date', source.end_date,
      'meeting_time', source.meeting_time,
      'location', source.location
    ),
    affected,
    going
  );

  RETURN COALESCE(NEW, OLD);
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_listing_facts_changed()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF (NEW.start_date, NEW.end_date, NEW.location, NEW.cancelled_at)
    IS DISTINCT FROM (OLD.start_date, OLD.end_date, OLD.location, OLD.cancelled_at) THEN
    NEW.facts_changed_at := now();
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.normalize_place_text(value text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT btrim(regexp_replace(
    lower(translate(coalesce(value, ''), 'áéíóöőúüűÁÉÍÓÖŐÚÜŰ', 'aeiooouuuaeiooouuu')),
    '[^a-z0-9]+', ' ', 'g'
  ))
$function$;

CREATE OR REPLACE FUNCTION public.notify_event_cancelled()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  owner_id uuid;
  boat_label text;
BEGIN
  IF COALESCE(OLD.end_date, OLD.start_date) < current_date THEN
    RETURN OLD;
  END IF;

  SELECT boat.user_id, boat.name INTO owner_id, boat_label
  FROM public.boats AS boat
  WHERE boat.id = OLD.boat_id;

  INSERT INTO public.crew_notices (user_id, kind, boat_name, title, event_date)
  SELECT recipient.user_id, 'event-cancelled', boat_label, OLD.title, OLD.start_date
  FROM (
    SELECT member.user_id
    FROM public.boat_team_members AS member
    WHERE member.boat_id = OLD.boat_id AND member.status = 'active' AND member.user_id IS NOT NULL
    UNION
    SELECT attendee.user_id
    FROM public.boat_event_attendees AS attendee
    WHERE attendee.event_id = OLD.id
  ) AS recipient
  WHERE recipient.user_id IS DISTINCT FROM owner_id;

  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.owner_soft_delete_ad(p_ad_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  deleted_ad_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'A hirdetés törléséhez aktív, bejelentkezett fiók szükséges.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.ads
  SET is_active = false,
      is_deleted = true,
      deleted_at = now()
  WHERE id = p_ad_id
    AND user_id = (SELECT auth.uid())
    AND COALESCE(is_deleted, false) IS FALSE
  RETURNING id INTO deleted_ad_id;

  RETURN deleted_ad_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.owns_ad(p_ad_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.ads AS listing
    WHERE listing.id = p_ad_id
      AND listing.user_id = (SELECT auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.owns_boat(p_boat_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.boats AS boat
    WHERE boat.id = p_boat_id
      AND boat.user_id = (SELECT auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.owns_event(p_event_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.boat_events AS event
    WHERE event.id = p_event_id
      AND public.owns_boat(event.boat_id)
  );
$function$;

CREATE OR REPLACE FUNCTION public.place_key_for(value text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.prevent_ad_reactivation_by_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND OLD.is_active IS FALSE AND NEW.is_active IS TRUE THEN
    RAISE EXCEPTION 'Ezt a hirdetést csak adminisztrátor kapcsolhatja vissza.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_admin_managed_user_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL
    AND (
      NEW.is_deleted IS DISTINCT FROM OLD.is_deleted
      OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
      OR NEW.is_banned IS DISTINCT FROM OLD.is_banned
      OR NEW.banned_at IS DISTINCT FROM OLD.banned_at
    ) THEN
    RAISE EXCEPTION 'A fiók állapotát csak adminisztrátor módosíthatja.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_owner_application()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  listing_owner_id uuid;
begin
  if tg_op = 'INSERT'
    and auth.uid() is not null
    and new.user_id <> auth.uid() then
    raise exception 'A jelentkezés csak a bejelentkezett felhasználó nevében adható be.'
      using errcode = '42501';
  end if;

  if tg_op = 'UPDATE'
    and (new.user_id is distinct from old.user_id or new.ad_id is distinct from old.ad_id)
    and auth.uid() is not null
    and new.user_id <> auth.uid() then
    raise exception 'A jelentkezés csak a bejelentkezett felhasználó nevében adható be.'
      using errcode = '42501';
  end if;

  select listing.user_id
  into listing_owner_id
  from public.ads as listing
  where listing.id = new.ad_id;

  if listing_owner_id is not null and listing_owner_id = new.user_id then
    raise exception 'Saját hirdetésre nem lehet jelentkezni.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_soft_delete_by_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL
    AND (
      NEW.is_deleted IS DISTINCT FROM OLD.is_deleted
      OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
      OR (
        TG_TABLE_NAME = 'ads'
        AND (to_jsonb(NEW) ->> 'deletion_reason') IS DISTINCT FROM (to_jsonb(OLD) ->> 'deletion_reason')
      )
    ) THEN
    IF TG_TABLE_NAME = 'ads'
      AND OLD.user_id = (SELECT auth.uid())
      AND OLD.is_deleted IS NOT TRUE
      AND NEW.is_deleted IS TRUE
      AND NEW.deleted_at IS NOT NULL THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Ezt az elemet csak adminisztrátor törölheti.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_user_identity_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL
    AND (
      NEW.email IS DISTINCT FROM OLD.email
      OR NEW.role IS DISTINCT FROM OLD.role
    ) THEN
    RAISE EXCEPTION 'A felhasználó email-címe és szerepköre nem módosítható közvetlenül.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.remember_listing_facts()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  SELECT jsonb_build_object('start_date', ad.start_date, 'end_date', ad.end_date, 'location', ad.location)
  INTO NEW.known_facts
  FROM public.ads AS ad
  WHERE ad.id = NEW.ad_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.revoke_application_contact(p_application_id uuid, p_event_id uuid DEFAULT NULL::uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  target_user_id uuid;
  target_boat_id uuid;
  current_status text;
begin
  select application_record.user_id, listing.boat_id, application_record.status
  into target_user_id, target_boat_id, current_status
  from public.applications as application_record
  join public.ads as listing on listing.id = application_record.ad_id
  where application_record.id = p_application_id
    and listing.user_id = auth.uid()
  for update of application_record;

  if not found then
    raise exception 'A jelentkezés nem található, vagy nincs jogosultságod módosítani.';
  end if;

  if current_status <> 'accepted' then
    raise exception 'A jelentkezés állapota időközben megváltozott.';
  end if;

  if p_event_id is not null and not exists (
    select 1
    from public.boat_events as event_record
    where event_record.id = p_event_id
      and event_record.boat_id = target_boat_id
  ) then
    raise exception 'Az esemény nem tartozik ehhez a hajóhoz.';
  end if;

  update public.applications
  set status = 'pending',
      captain_contact_shared_at = null,
      captain_contact_name = null,
      captain_contact_email = null,
      captain_contact_phone = null
  where id = p_application_id;

  if p_event_id is not null then
    delete from public.boat_event_attendees
    where event_id = p_event_id
      and user_id = target_user_id;
  end if;

  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.set_ad_deletion_reason()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.is_deleted IS TRUE AND OLD.is_deleted IS DISTINCT FROM TRUE THEN
    IF (SELECT auth.uid()) IS NOT NULL AND OLD.user_id = (SELECT auth.uid()) THEN
      NEW.deletion_reason := 'owner';
    ELSIF NEW.deletion_reason = 'expired' THEN
      RETURN NEW;
    ELSE
      NEW.deletion_reason := 'admin';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_admin_user_email_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  SELECT auth_user.email
  INTO NEW.email_snapshot
  FROM auth.users AS auth_user
  WHERE auth_user.id = NEW.user_id;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_application_decided_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('accepted', 'rejected') THEN
    NEW.decided_at = now();
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_own_profile_identity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL THEN
    SELECT account.email
    INTO NEW.email
    FROM auth.users AS account
    WHERE account.id = (SELECT auth.uid());

    NEW.is_deleted := false;
    NEW.deleted_at := NULL;
    NEW.is_banned := false;
    NEW.banned_at := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_place_key()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_TABLE_NAME = 'boats' THEN
    NEW.place_key := public.place_key_for(NEW.harbor);
  ELSE
    NEW.place_key := public.place_key_for(NEW.location);
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.sync_admin_user_email_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.admin_users
  SET email_snapshot = NEW.email
  WHERE user_id = NEW.id
    AND email_snapshot IS DISTINCT FROM NEW.email;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_event_listings()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  linked uuid[];
BEGIN
  SELECT COALESCE(array_agg(ad.id), '{}')
  INTO linked
  FROM public.ads AS ad
  WHERE ad.boat_id = OLD.boat_id
    AND ad.is_deleted IS NOT TRUE
    AND (
      ad.event_id = OLD.id
      OR (
        ad.event_id IS NULL
        AND ad.cancelled_at IS NULL
        AND ad.commitment = 'egy-verseny'
        AND ad.start_date = OLD.start_date
        AND lower(btrim(ad.title)) = lower(btrim(OLD.title))
        AND lower(btrim(ad.location)) = lower(btrim(OLD.location))
      )
    );

  IF TG_OP = 'UPDATE' THEN
    UPDATE public.ads
    SET event_id = NEW.id,
        title = NEW.title,
        location = NEW.location,
        start_date = NEW.start_date,
        end_date = NEW.end_date,
        date_text = to_char(NEW.start_date, 'YYYY. MM. DD.') || COALESCE(' – ' || to_char(NEW.end_date, 'YYYY. MM. DD.'), '')
    WHERE id = ANY (linked);
    RETURN NEW;
  END IF;

  -- Törölt esemény: a hirdetése lezárul. Elmúlt eseménynél nincs teendő, az a hirdetés már lejárt.
  IF COALESCE(OLD.end_date, OLD.start_date) >= current_date THEN
    UPDATE public.ads
    SET is_active = false, cancelled_at = now()
    WHERE id = ANY (linked);

    -- Aki a csapat tagja vagy már az eseményen van, az az elmaradásról a csapat levelét kapja.
    UPDATE public.applications AS application
    SET known_facts = '{"cancelled": true}'
    WHERE application.ad_id = ANY (linked)
      AND (
        EXISTS (
          SELECT 1 FROM public.boat_event_attendees AS attendee
          WHERE attendee.event_id = OLD.id AND attendee.user_id = application.user_id
        )
        OR EXISTS (
          SELECT 1 FROM public.boat_team_members AS member
          WHERE member.boat_id = OLD.boat_id AND member.user_id = application.user_id AND member.status = 'active'
        )
      );
  END IF;
  RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_user_email_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  -- A citext oszlopokat ::text alakban hasonlítjuk, mert üres search_path mellett a citext műveletei nem látszanak.
  old_address text := lower(btrim(COALESCE(OLD.email, '')));
  new_address text := lower(btrim(COALESCE(NEW.email, '')));
BEGIN
  IF new_address = '' OR new_address = old_address THEN
    RETURN NEW;
  END IF;

  UPDATE public.users SET email = NEW.email WHERE id = NEW.id;

  -- Hajónként egy cím egyszer szerepelhet, ezért előbb az útban lévő sorok mennek.
  -- Ha a kikerült tag az új címére friss meghívót kapott, a meghívó sora marad meg.
  DELETE FROM public.boat_team_members AS own
  WHERE own.user_id = NEW.id
    AND own.status = 'removed'
    AND EXISTS (
      SELECT 1 FROM public.boat_team_members AS other
      WHERE other.boat_id = own.boat_id
        AND other.id <> own.id
        AND other.status = 'invited'
        AND lower(other.email::text) = new_address
    );

  DELETE FROM public.boat_team_members AS other
  USING public.boat_team_members AS own
  WHERE own.user_id = NEW.id
    AND other.boat_id = own.boat_id
    AND other.id <> own.id
    AND lower(other.email::text) = new_address;

  UPDATE public.boat_team_members SET email = new_address WHERE user_id = NEW.id;

  -- A még fiók nélküli meghívott sorok a régi címről.
  DELETE FROM public.boat_team_members AS previous
  WHERE previous.user_id IS NULL
    AND previous.status = 'invited'
    AND lower(previous.email::text) = old_address
    AND EXISTS (
      SELECT 1 FROM public.boat_team_members AS other
      WHERE other.boat_id = previous.boat_id
        AND other.id <> previous.id
        AND lower(other.email::text) = new_address
    );

  UPDATE public.boat_team_members
  SET email = new_address
  WHERE user_id IS NULL AND status = 'invited' AND lower(email::text) = old_address;

  -- Függő meghívók. Ha az új címre is van ugyanattól a hajótól, a régi elévül.
  UPDATE public.boat_team_invitations AS previous
  SET status = 'cancelled'
  WHERE previous.status = 'pending'
    AND lower(previous.invitee_email::text) = old_address
    AND EXISTS (
      SELECT 1 FROM public.boat_team_invitations AS other
      WHERE other.boat_id = previous.boat_id
        AND other.status = 'pending'
        AND lower(other.invitee_email::text) = new_address
    );

  UPDATE public.boat_team_invitations
  SET invitee_email = new_address
  WHERE status = 'pending' AND lower(invitee_email::text) = old_address;

  -- Ahol már aktív tag, ott az új címére szóló meghívónak nincs dolga.
  UPDATE public.boat_team_invitations AS invitation
  SET status = 'accepted', accepted_at = now(), accepted_by_user_id = NEW.id
  WHERE invitation.status = 'pending'
    AND lower(invitation.invitee_email::text) = new_address
    AND EXISTS (
      SELECT 1 FROM public.boat_team_members AS member
      WHERE member.boat_id = invitation.boat_id
        AND member.user_id = NEW.id
        AND member.status = 'active'
    );

  -- Az elfogadott jelentkezőknek kiadott kapitányi e-mail-cím.
  UPDATE public.applications AS application
  SET captain_contact_email = NEW.email
  FROM public.ads AS ad
  WHERE ad.id = application.ad_id
    AND ad.user_id = NEW.id
    AND lower(application.captain_contact_email) = old_address;

  -- A visszajelzésekre adott válasz erre a címre megy (app/api/admin/support).
  UPDATE public.test_feedback SET user_email = NEW.email WHERE user_id = NEW.id;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.track_event_withdrawal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  target_event uuid;
  person uuid;
  was_going boolean := false;
  is_going boolean := false;
  owner_id uuid;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    target_event := OLD.event_id;
    person := OLD.user_id;
    was_going := OLD.status = 'confirmed';
  END IF;
  IF TG_OP <> 'DELETE' THEN
    target_event := NEW.event_id;
    person := NEW.user_id;
    is_going := NEW.status = 'confirmed';
  END IF;
  IF was_going = is_going THEN
    RETURN NULL;
  END IF;

  SELECT boat.user_id INTO owner_id
  FROM public.boat_events AS event
  JOIN public.boats AS boat ON boat.id = event.boat_id
  WHERE event.id = target_event AND COALESCE(event.end_date, event.start_date) >= current_date;

  IF owner_id IS NULL OR owner_id = person THEN
    RETURN NULL;
  END IF;

  IF auth.uid() = owner_id THEN
    UPDATE public.event_withdrawals
    SET captain_knows = NOT is_going
    WHERE event_id = target_event AND user_id = person;
  ELSIF was_going THEN
    INSERT INTO public.event_withdrawals (event_id, user_id)
    VALUES (target_event, person)
    ON CONFLICT (event_id, user_id) DO NOTHING;
  END IF;

  RETURN NULL;
END;
$function$;

create or replace view public.public_application_counts with (security_barrier=true) as
 SELECT application.ad_id,
    count(*)::integer AS application_count,
    count(*) FILTER (WHERE application.status <> 'rejected'::text)::integer AS active_application_count
   FROM applications application
     JOIN ads listing ON listing.id = application.ad_id
  WHERE listing.is_active IS TRUE AND COALESCE(listing.is_deleted, false) IS FALSE
  GROUP BY application.ad_id;

create or replace view public.visible_event_participant_profiles with (security_barrier=true) as
 SELECT DISTINCT profile.id,
    profile.full_name,
    profile.avatar_url
   FROM users profile
     JOIN boat_event_attendees attendee ON attendee.user_id = profile.id
  WHERE profile.is_banned IS FALSE AND profile.is_deleted IS FALSE AND (can_manage_event(attendee.event_id) OR is_event_attendee(attendee.event_id));

CREATE TRIGGER set_admin_user_email_snapshot BEFORE INSERT OR UPDATE OF user_id ON admin_users FOR EACH ROW EXECUTE FUNCTION set_admin_user_email_snapshot();

CREATE TRIGGER ads_mark_facts_changed BEFORE UPDATE ON ads FOR EACH ROW EXECUTE FUNCTION mark_listing_facts_changed();

CREATE TRIGGER ads_set_place_key BEFORE INSERT OR UPDATE ON ads FOR EACH ROW EXECUTE FUNCTION set_place_key();

CREATE TRIGGER prevent_ad_reactivation_by_user BEFORE UPDATE OF is_active ON ads FOR EACH ROW EXECUTE FUNCTION prevent_ad_reactivation_by_user();

CREATE TRIGGER prevent_soft_delete_by_user BEFORE UPDATE OF is_deleted, deleted_at, deletion_reason ON ads FOR EACH ROW EXECUTE FUNCTION prevent_soft_delete_by_user();

CREATE TRIGGER set_ad_deletion_reason BEFORE UPDATE OF is_deleted ON ads FOR EACH ROW EXECUTE FUNCTION set_ad_deletion_reason();

CREATE TRIGGER applications_remember_listing_facts BEFORE INSERT ON applications FOR EACH ROW EXECUTE FUNCTION remember_listing_facts();

CREATE TRIGGER applications_set_decided_at BEFORE UPDATE OF status ON applications FOR EACH ROW EXECUTE FUNCTION set_application_decided_at();

CREATE TRIGGER enforce_application_limit BEFORE INSERT ON applications FOR EACH ROW EXECUTE FUNCTION enforce_application_limit();

CREATE TRIGGER prevent_owner_application BEFORE INSERT OR UPDATE OF user_id, ad_id ON applications FOR EACH ROW EXECUTE FUNCTION prevent_owner_application();

CREATE TRIGGER boat_event_attendees_set_updated_at BEFORE UPDATE ON boat_event_attendees FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER boat_event_attendees_track_withdrawal AFTER INSERT OR DELETE OR UPDATE OF status ON boat_event_attendees FOR EACH ROW EXECUTE FUNCTION track_event_withdrawal();

CREATE TRIGGER boat_event_owner_auto_attendee AFTER INSERT ON boat_events FOR EACH ROW EXECUTE FUNCTION add_event_owner_as_attendee();

CREATE TRIGGER boat_events_close_listings BEFORE DELETE ON boat_events FOR EACH ROW EXECUTE FUNCTION sync_event_listings();

CREATE TRIGGER boat_events_log_deleted BEFORE DELETE ON boat_events FOR EACH ROW EXECUTE FUNCTION log_event_update();

CREATE TRIGGER boat_events_log_saved AFTER INSERT OR UPDATE ON boat_events FOR EACH ROW EXECUTE FUNCTION log_event_update();

CREATE TRIGGER boat_events_notify_cancelled BEFORE DELETE ON boat_events FOR EACH ROW EXECUTE FUNCTION notify_event_cancelled();

CREATE TRIGGER boat_events_set_place_key BEFORE INSERT OR UPDATE ON boat_events FOR EACH ROW EXECUTE FUNCTION set_place_key();

CREATE TRIGGER boat_events_set_updated_at BEFORE UPDATE ON boat_events FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER boat_events_sync_listings AFTER UPDATE OF title, start_date, end_date, location ON boat_events FOR EACH ROW WHEN (old.title IS DISTINCT FROM new.title OR old.start_date IS DISTINCT FROM new.start_date OR old.end_date IS DISTINCT FROM new.end_date OR old.location IS DISTINCT FROM new.location) EXECUTE FUNCTION sync_event_listings();

CREATE TRIGGER prevent_soft_delete_by_user BEFORE UPDATE OF is_deleted, deleted_at ON boat_events FOR EACH ROW EXECUTE FUNCTION prevent_soft_delete_by_user();

CREATE TRIGGER boat_team_members_handle_removed AFTER UPDATE OF status ON boat_team_members FOR EACH ROW WHEN (old.status = 'active'::text AND new.status = 'removed'::text AND new.user_id IS NOT NULL) EXECUTE FUNCTION handle_team_member_removed();

CREATE TRIGGER boats_set_place_key BEFORE INSERT OR UPDATE ON boats FOR EACH ROW EXECUTE FUNCTION set_place_key();

CREATE TRIGGER prevent_soft_delete_by_user BEFORE UPDATE OF is_deleted, deleted_at ON boats FOR EACH ROW EXECUTE FUNCTION prevent_soft_delete_by_user();

CREATE TRIGGER prevent_admin_managed_user_fields BEFORE UPDATE OF is_deleted, deleted_at, is_banned, banned_at ON users FOR EACH ROW EXECUTE FUNCTION prevent_admin_managed_user_fields();

CREATE TRIGGER prevent_user_identity_change BEFORE UPDATE OF email, role ON users FOR EACH ROW EXECUTE FUNCTION prevent_user_identity_change();

CREATE TRIGGER set_own_profile_identity BEFORE INSERT ON users FOR EACH ROW EXECUTE FUNCTION set_own_profile_identity();

CREATE TRIGGER sync_admin_user_email_snapshot AFTER UPDATE OF email ON auth.users FOR EACH ROW EXECUTE FUNCTION sync_admin_user_email_snapshot();

CREATE TRIGGER sync_user_email_change AFTER UPDATE OF email ON auth.users FOR EACH ROW WHEN (old.email::text IS DISTINCT FROM new.email::text) EXECUTE FUNCTION sync_user_email_change();

alter table public.ad_reports enable row level security;

alter table public.admin_users enable row level security;

alter table public.ads enable row level security;

alter table public.app_errors enable row level security;

alter table public.apple_signin_tokens enable row level security;

alter table public.applications enable row level security;

alter table public.boat_event_attendees enable row level security;

alter table public.boat_events enable row level security;

alter table public.boat_invite_links enable row level security;

alter table public.boat_join_requests enable row level security;

alter table public.boat_team_invitations enable row level security;

alter table public.boat_team_members enable row level security;

alter table public.boats enable row level security;

alter table public.crew_notices enable row level security;

alter table public.email_log enable row level security;

alter table public.email_preferences enable row level security;

alter table public.push_devices enable row level security;

alter table public.push_log enable row level security;

create policy push_devices_select_own on public.push_devices as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy push_devices_delete_own on public.push_devices as PERMISSIVE for DELETE to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

alter table public.event_updates enable row level security;

alter table public.event_withdrawals enable row level security;

alter table public.job_runs enable row level security;

alter table public.marketing_drafts enable row level security;

alter table public.moderation_checks enable row level security;

alter table public.support_tickets enable row level security;

alter table public.test_feedback enable row level security;

alter table public.users enable row level security;

create policy ad_reports_insert_self on public.ad_reports as PERMISSIVE for INSERT to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy ad_reports_select_self on public.ad_reports as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy active_account_required on public.ads as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy ads_insert_boat_owner on public.ads as PERMISSIVE for INSERT to authenticated with check (((user_id = ( SELECT auth.uid() AS uid)) AND owns_boat(boat_id)));

create policy ads_select_public_or_owner on public.ads as PERMISSIVE for SELECT to anon, authenticated using ((((user_id = ( SELECT auth.uid() AS uid)) OR ((is_active IS TRUE) AND (COALESCE(is_deleted, false) IS FALSE))) AND is_public_boat(boat_id, user_id)));

create policy ads_update_owner on public.ads as PERMISSIVE for UPDATE to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check (((user_id = ( SELECT auth.uid() AS uid)) AND owns_boat(boat_id)));

create policy hide_soft_deleted on public.ads as RESTRICTIVE for SELECT to anon, authenticated using ((COALESCE(is_deleted, false) IS FALSE));

create policy active_account_required on public.applications as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy applications_insert_self on public.applications as PERMISSIVE for INSERT to authenticated with check (((user_id = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND (EXISTS ( SELECT 1
   FROM ads listing
  WHERE ((listing.id = applications.ad_id) AND (listing.user_id <> ( SELECT auth.uid() AS uid)) AND (listing.is_active IS TRUE) AND (COALESCE(listing.is_deleted, false) IS FALSE))))));

create policy applications_select_applicant_or_listing_owner on public.applications as PERMISSIVE for SELECT to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR owns_ad(ad_id)));

create policy active_account_required on public.boat_event_attendees as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy boat_event_attendees_delete_related on public.boat_event_attendees as PERMISSIVE for DELETE to authenticated using ((owns_event(event_id) OR (user_id = ( SELECT auth.uid() AS uid))));

create policy boat_event_attendees_insert_related on public.boat_event_attendees as PERMISSIVE for INSERT to authenticated with check ((((user_id = ( SELECT auth.uid() AS uid)) AND can_manage_event(event_id)) OR (owns_event(event_id) AND (is_member_of_owned_boat(user_id) OR is_applicant_to_owned_ad(user_id)))));

create policy boat_event_attendees_select_related on public.boat_event_attendees as PERMISSIVE for SELECT to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR can_manage_event(event_id)));

create policy boat_event_attendees_update_related on public.boat_event_attendees as PERMISSIVE for UPDATE to authenticated using ((owns_event(event_id) OR ((user_id = ( SELECT auth.uid() AS uid)) AND can_manage_event(event_id)))) with check ((owns_event(event_id) OR ((user_id = ( SELECT auth.uid() AS uid)) AND can_manage_event(event_id))));

create policy active_account_required on public.boat_events as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy boat_events_delete_owner on public.boat_events as PERMISSIVE for DELETE to authenticated using (owns_boat(boat_id));

create policy boat_events_insert_owner on public.boat_events as PERMISSIVE for INSERT to authenticated with check (owns_boat(boat_id));

create policy boat_events_select_related on public.boat_events as PERMISSIVE for SELECT to authenticated using ((owns_boat(boat_id) OR is_active_boat_team_member(boat_id) OR is_event_attendee(id)));

create policy boat_events_update_owner on public.boat_events as PERMISSIVE for UPDATE to authenticated using (owns_boat(boat_id)) with check (owns_boat(boat_id));

create policy hide_soft_deleted on public.boat_events as RESTRICTIVE for SELECT to anon, authenticated using ((COALESCE(is_deleted, false) IS FALSE));

create policy active_account_required on public.boat_team_invitations as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy boat_team_invitations_select_owner on public.boat_team_invitations as PERMISSIVE for SELECT to authenticated using (owns_boat(boat_id));

create policy boat_team_invitations_update_owner on public.boat_team_invitations as PERMISSIVE for UPDATE to authenticated using (owns_boat(boat_id)) with check ((owns_boat(boat_id) AND (status = 'cancelled'::text)));

create policy active_account_required on public.boat_team_members as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy boat_team_members_select_self_or_owner on public.boat_team_members as PERMISSIVE for SELECT to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR owns_boat(boat_id)));

create policy boat_team_members_update_owner on public.boat_team_members as PERMISSIVE for UPDATE to authenticated using (owns_boat(boat_id)) with check ((owns_boat(boat_id) AND (status = 'removed'::text)));

create policy active_account_required on public.boats as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy boats_insert_owner on public.boats as PERMISSIVE for INSERT to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy boats_select_visible on public.boats as PERMISSIVE for SELECT to anon, authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR ((is_active_boat_team_member(id) OR (EXISTS ( SELECT 1
   FROM ads listing
  WHERE ((listing.boat_id = boats.id) AND (listing.is_active IS TRUE) AND (COALESCE(listing.is_deleted, false) IS FALSE))))) AND is_public_boat(id, user_id))));

create policy boats_update_owner on public.boats as PERMISSIVE for UPDATE to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy hide_soft_deleted on public.boats as RESTRICTIVE for SELECT to anon, authenticated using ((COALESCE(is_deleted, false) IS FALSE));

create policy crew_notices_select_own on public.crew_notices as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy active_account_required on public.test_feedback as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy active_account_required on public.users as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy hide_soft_deleted on public.users as RESTRICTIVE for SELECT to anon, authenticated using ((COALESCE(is_deleted, false) IS FALSE));

create policy users_insert_self on public.users as PERMISSIVE for INSERT to authenticated with check ((id = ( SELECT auth.uid() AS uid)));

create policy users_select_self_or_related on public.users as PERMISSIVE for SELECT to authenticated using (((id = ( SELECT auth.uid() AS uid)) OR is_applicant_to_owned_ad(id) OR is_member_of_owned_boat(id)));

create policy users_update_self on public.users as PERMISSIVE for UPDATE to authenticated using ((id = ( SELECT auth.uid() AS uid))) with check ((id = ( SELECT auth.uid() AS uid)));

create policy active_account_required on storage.objects as RESTRICTIVE for ALL to authenticated using (is_active_user()) with check (is_active_user());

create policy avatars_delete_own on storage.objects as PERMISSIVE for DELETE to authenticated using (((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))));

create policy avatars_insert_own on storage.objects as PERMISSIVE for INSERT to authenticated with check (((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))));

create policy avatars_select_own on storage.objects as PERMISSIVE for SELECT to authenticated using (((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))));

create policy avatars_update_own on storage.objects as PERMISSIVE for UPDATE to authenticated using (((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text)))) with check (((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))));

create policy boats_delete_own_image on storage.objects as PERMISSIVE for DELETE to authenticated using (((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))));

create policy boats_insert_own_image on storage.objects as PERMISSIVE for INSERT to authenticated with check (((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))));

create policy boats_select_own_image on storage.objects as PERMISSIVE for SELECT to authenticated using (((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))));

create policy boats_update_own_image on storage.objects as PERMISSIVE for UPDATE to authenticated using (((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text)))) with check (((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))));

create policy storage_avatars_insert on storage.objects as PERMISSIVE for INSERT to public with check ((bucket_id = 'avatars'::text));

create policy storage_boats_insert on storage.objects as PERMISSIVE for INSERT to authenticated with check ((bucket_id = 'boats'::text));

create policy storage_client_buckets_only on storage.objects as RESTRICTIVE for ALL to anon, authenticated using ((bucket_id = ANY (ARRAY['avatars'::text, 'boats'::text]))) with check ((bucket_id = ANY (ARRAY['avatars'::text, 'boats'::text])));

create policy storage_delete_authenticated on storage.objects as PERMISSIVE for DELETE to authenticated using ((bucket_id = ANY (ARRAY['avatars'::text, 'boats'::text])));

create policy storage_manage_authenticated on storage.objects as PERMISSIVE for UPDATE to authenticated using ((bucket_id = ANY (ARRAY['avatars'::text, 'boats'::text])));

create policy storage_private_object_delete_guard on storage.objects as RESTRICTIVE for DELETE to anon, authenticated using (((bucket_id <> ALL (ARRAY['avatars'::text, 'boats'::text])) OR ((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))) OR ((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text)))));

create policy storage_private_object_insert_guard on storage.objects as RESTRICTIVE for INSERT to anon, authenticated with check (((bucket_id <> ALL (ARRAY['avatars'::text, 'boats'::text])) OR ((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))) OR ((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text)))));

create policy storage_private_object_select_guard on storage.objects as RESTRICTIVE for SELECT to anon, authenticated using (((bucket_id <> ALL (ARRAY['avatars'::text, 'boats'::text])) OR ((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))) OR ((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text)))));

create policy storage_private_object_update_guard on storage.objects as RESTRICTIVE for UPDATE to anon, authenticated using (((bucket_id <> ALL (ARRAY['avatars'::text, 'boats'::text])) OR ((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))) OR ((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))))) with check (((bucket_id <> ALL (ARRAY['avatars'::text, 'boats'::text])) OR ((bucket_id = 'avatars'::text) AND (name ~~ (('avatars/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text))) OR ((bucket_id = 'boats'::text) AND (name ~~ (('boats/'::text || (( SELECT auth.uid() AS uid))::text) || '-%'::text)))));

revoke all on table public.ad_reports from anon, authenticated;

revoke all on table public.admin_users from anon, authenticated;

revoke all on table public.ads from anon, authenticated;

revoke all on table public.app_errors from anon, authenticated;

revoke all on table public.apple_signin_tokens from anon, authenticated;

revoke all on table public.applications from anon, authenticated;

revoke all on table public.boat_event_attendees from anon, authenticated;

revoke all on table public.boat_events from anon, authenticated;

revoke all on table public.boat_invite_links from anon, authenticated;

revoke all on table public.boat_join_requests from anon, authenticated;

revoke all on table public.boat_team_invitations from anon, authenticated;

revoke all on table public.boat_team_members from anon, authenticated;

revoke all on table public.boats from anon, authenticated;

revoke all on table public.crew_notices from anon, authenticated;

revoke all on table public.email_log from anon, authenticated;

revoke all on table public.email_preferences from anon, authenticated;

revoke all on table public.push_devices from anon, authenticated;

grant select, delete on table public.push_devices to authenticated;

revoke all on table public.push_log from anon, authenticated;

revoke all on table public.event_updates from anon, authenticated;

revoke all on table public.event_withdrawals from anon, authenticated;

revoke all on table public.job_runs from anon, authenticated;

revoke all on table public.marketing_drafts from anon, authenticated;

revoke all on table public.moderation_checks from anon, authenticated;

revoke all on table public.public_application_counts from anon, authenticated;

revoke all on table public.support_tickets from anon, authenticated;

revoke all on table public.test_feedback from anon, authenticated;

revoke all on table public.users from anon, authenticated;

revoke all on table public.visible_event_participant_profiles from anon, authenticated;

grant maintain on table public.ad_reports to anon;

grant maintain on table public.ad_reports to authenticated;

grant references on table public.ad_reports to anon;

grant references on table public.ad_reports to authenticated;

grant select on table public.ad_reports to anon;

grant select on table public.ad_reports to authenticated;

grant trigger on table public.ad_reports to anon;

grant trigger on table public.ad_reports to authenticated;

grant truncate on table public.ad_reports to anon;

grant truncate on table public.ad_reports to authenticated;

grant delete on table public.ads to anon;

grant delete on table public.ads to authenticated;

grant insert on table public.ads to anon;

grant insert on table public.ads to authenticated;

grant maintain on table public.ads to anon;

grant maintain on table public.ads to authenticated;

grant references on table public.ads to anon;

grant references on table public.ads to authenticated;

grant select on table public.ads to anon;

grant select on table public.ads to authenticated;

grant trigger on table public.ads to anon;

grant trigger on table public.ads to authenticated;

grant truncate on table public.ads to anon;

grant truncate on table public.ads to authenticated;

grant update on table public.ads to anon;

grant update on table public.ads to authenticated;

grant maintain on table public.applications to anon;

grant maintain on table public.applications to authenticated;

grant references on table public.applications to anon;

grant references on table public.applications to authenticated;

grant select on table public.applications to anon;

grant select on table public.applications to authenticated;

grant trigger on table public.applications to anon;

grant trigger on table public.applications to authenticated;

grant truncate on table public.applications to anon;

grant truncate on table public.applications to authenticated;

grant delete on table public.boat_event_attendees to anon;

grant delete on table public.boat_event_attendees to authenticated;

grant maintain on table public.boat_event_attendees to anon;

grant maintain on table public.boat_event_attendees to authenticated;

grant references on table public.boat_event_attendees to anon;

grant references on table public.boat_event_attendees to authenticated;

grant select on table public.boat_event_attendees to anon;

grant select on table public.boat_event_attendees to authenticated;

grant trigger on table public.boat_event_attendees to anon;

grant trigger on table public.boat_event_attendees to authenticated;

grant truncate on table public.boat_event_attendees to anon;

grant truncate on table public.boat_event_attendees to authenticated;

grant delete on table public.boat_events to anon;

grant delete on table public.boat_events to authenticated;

grant maintain on table public.boat_events to anon;

grant maintain on table public.boat_events to authenticated;

grant references on table public.boat_events to anon;

grant references on table public.boat_events to authenticated;

grant select on table public.boat_events to anon;

grant select on table public.boat_events to authenticated;

grant trigger on table public.boat_events to anon;

grant trigger on table public.boat_events to authenticated;

grant truncate on table public.boat_events to anon;

grant truncate on table public.boat_events to authenticated;

grant delete on table public.boat_team_invitations to anon;

grant delete on table public.boat_team_invitations to authenticated;

grant insert on table public.boat_team_invitations to anon;

grant insert on table public.boat_team_invitations to authenticated;

grant maintain on table public.boat_team_invitations to anon;

grant maintain on table public.boat_team_invitations to authenticated;

grant references on table public.boat_team_invitations to anon;

grant references on table public.boat_team_invitations to authenticated;

grant select on table public.boat_team_invitations to anon;

grant select on table public.boat_team_invitations to authenticated;

grant trigger on table public.boat_team_invitations to anon;

grant trigger on table public.boat_team_invitations to authenticated;

grant truncate on table public.boat_team_invitations to anon;

grant truncate on table public.boat_team_invitations to authenticated;

grant delete on table public.boat_team_members to anon;

grant delete on table public.boat_team_members to authenticated;

grant insert on table public.boat_team_members to anon;

grant insert on table public.boat_team_members to authenticated;

grant maintain on table public.boat_team_members to anon;

grant maintain on table public.boat_team_members to authenticated;

grant references on table public.boat_team_members to anon;

grant references on table public.boat_team_members to authenticated;

grant select on table public.boat_team_members to anon;

grant select on table public.boat_team_members to authenticated;

grant trigger on table public.boat_team_members to anon;

grant trigger on table public.boat_team_members to authenticated;

grant truncate on table public.boat_team_members to anon;

grant truncate on table public.boat_team_members to authenticated;

grant delete on table public.boats to anon;

grant delete on table public.boats to authenticated;

grant insert on table public.boats to anon;

grant insert on table public.boats to authenticated;

grant maintain on table public.boats to anon;

grant maintain on table public.boats to authenticated;

grant references on table public.boats to anon;

grant references on table public.boats to authenticated;

grant select on table public.boats to anon;

grant select on table public.boats to authenticated;

grant trigger on table public.boats to anon;

grant trigger on table public.boats to authenticated;

grant truncate on table public.boats to anon;

grant truncate on table public.boats to authenticated;

grant update on table public.boats to anon;

grant update on table public.boats to authenticated;

grant select on table public.crew_notices to authenticated;

grant delete on table public.public_application_counts to anon;

grant delete on table public.public_application_counts to authenticated;

grant insert on table public.public_application_counts to anon;

grant insert on table public.public_application_counts to authenticated;

grant maintain on table public.public_application_counts to anon;

grant maintain on table public.public_application_counts to authenticated;

grant references on table public.public_application_counts to anon;

grant references on table public.public_application_counts to authenticated;

grant select on table public.public_application_counts to anon;

grant select on table public.public_application_counts to authenticated;

grant trigger on table public.public_application_counts to anon;

grant trigger on table public.public_application_counts to authenticated;

grant truncate on table public.public_application_counts to anon;

grant truncate on table public.public_application_counts to authenticated;

grant update on table public.public_application_counts to anon;

grant update on table public.public_application_counts to authenticated;

grant delete on table public.test_feedback to anon;

grant delete on table public.test_feedback to authenticated;

grant insert on table public.test_feedback to anon;

grant insert on table public.test_feedback to authenticated;

grant maintain on table public.test_feedback to anon;

grant maintain on table public.test_feedback to authenticated;

grant references on table public.test_feedback to anon;

grant references on table public.test_feedback to authenticated;

grant select on table public.test_feedback to anon;

grant select on table public.test_feedback to authenticated;

grant trigger on table public.test_feedback to anon;

grant trigger on table public.test_feedback to authenticated;

grant truncate on table public.test_feedback to anon;

grant truncate on table public.test_feedback to authenticated;

grant update on table public.test_feedback to anon;

grant update on table public.test_feedback to authenticated;

grant delete on table public.users to anon;

grant delete on table public.users to authenticated;

grant insert on table public.users to anon;

grant insert on table public.users to authenticated;

grant maintain on table public.users to anon;

grant maintain on table public.users to authenticated;

grant references on table public.users to anon;

grant references on table public.users to authenticated;

grant select on table public.users to anon;

grant select on table public.users to authenticated;

grant trigger on table public.users to anon;

grant trigger on table public.users to authenticated;

grant truncate on table public.users to anon;

grant truncate on table public.users to authenticated;

grant update on table public.users to anon;

grant update on table public.users to authenticated;

grant delete on table public.visible_event_participant_profiles to anon;

grant delete on table public.visible_event_participant_profiles to authenticated;

grant insert on table public.visible_event_participant_profiles to anon;

grant insert on table public.visible_event_participant_profiles to authenticated;

grant maintain on table public.visible_event_participant_profiles to anon;

grant maintain on table public.visible_event_participant_profiles to authenticated;

grant references on table public.visible_event_participant_profiles to anon;

grant references on table public.visible_event_participant_profiles to authenticated;

grant select on table public.visible_event_participant_profiles to anon;

grant select on table public.visible_event_participant_profiles to authenticated;

grant trigger on table public.visible_event_participant_profiles to anon;

grant trigger on table public.visible_event_participant_profiles to authenticated;

grant truncate on table public.visible_event_participant_profiles to anon;

grant truncate on table public.visible_event_participant_profiles to authenticated;

grant update on table public.visible_event_participant_profiles to anon;

grant update on table public.visible_event_participant_profiles to authenticated;

grant insert (ad_id) on table public.ad_reports to authenticated;

grant insert (extra_text) on table public.ad_reports to authenticated;

grant insert (report_type) on table public.ad_reports to authenticated;

grant insert (user_id) on table public.ad_reports to authenticated;

grant insert (ad_id) on table public.applications to authenticated;

grant insert (message) on table public.applications to authenticated;

grant insert (user_id) on table public.applications to authenticated;

grant insert (event_id) on table public.boat_event_attendees to authenticated;

grant insert (status) on table public.boat_event_attendees to authenticated;

grant update (status) on table public.boat_event_attendees to authenticated;

grant insert (user_id) on table public.boat_event_attendees to authenticated;

grant insert (boat_id) on table public.boat_events to authenticated;

grant insert (end_date) on table public.boat_events to authenticated;

grant update (end_date) on table public.boat_events to authenticated;

grant insert (is_one_day) on table public.boat_events to authenticated;

grant update (is_one_day) on table public.boat_events to authenticated;

grant insert (location) on table public.boat_events to authenticated;

grant update (location) on table public.boat_events to authenticated;

grant insert (meeting_time) on table public.boat_events to authenticated;

grant update (meeting_time) on table public.boat_events to authenticated;

grant insert (notes) on table public.boat_events to authenticated;

grant update (notes) on table public.boat_events to authenticated;

grant insert (start_date) on table public.boat_events to authenticated;

grant update (start_date) on table public.boat_events to authenticated;

grant insert (title) on table public.boat_events to authenticated;

grant update (title) on table public.boat_events to authenticated;

grant insert (type) on table public.boat_events to authenticated;

grant update (type) on table public.boat_events to authenticated;

grant update (status) on table public.boat_team_invitations to authenticated;

grant update (status) on table public.boat_team_members to authenticated;

revoke all on function public.accept_boat_team_invitation(p_token uuid, p_user_id uuid) from public, anon, authenticated;

revoke all on function public.add_event_owner_as_attendee() from public, anon, authenticated;

revoke all on function public.admin_restore_user(p_user_id uuid) from public, anon, authenticated;

revoke all on function public.admin_review_ad_report(p_report_id uuid, p_decision text) from public, anon, authenticated;

revoke all on function public.admin_soft_delete_boat(p_boat_id uuid) from public, anon, authenticated;

revoke all on function public.admin_soft_delete_user(p_user_id uuid) from public, anon, authenticated;

revoke all on function public.admin_user_listing_report_metrics() from public, anon, authenticated;

revoke all on function public.approve_boat_join_request(p_request_id uuid, p_captain_id uuid) from public, anon, authenticated;

revoke all on function public.can_manage_event(p_event_id uuid) from public, anon, authenticated;

revoke all on function public.create_boat_team_invitation(p_boat_id uuid, p_inviter_id uuid, p_invitee_email text, p_invited_name text, p_expires_in_days integer) from public, anon, authenticated;

revoke all on function public.enforce_application_limit() from public, anon, authenticated;

revoke all on function public.handle_team_member_removed() from public, anon, authenticated;

revoke all on function public.is_active_boat_team_member(p_boat_id uuid) from public, anon, authenticated;

revoke all on function public.is_active_user() from public, anon, authenticated;

revoke all on function public.is_admin() from public, anon, authenticated;

revoke all on function public.is_applicant_to_owned_ad(p_profile_user_id uuid) from public, anon, authenticated;

revoke all on function public.is_event_attendee(p_event_id uuid) from public, anon, authenticated;

revoke all on function public.is_member_of_owned_boat(p_profile_user_id uuid) from public, anon, authenticated;

revoke all on function public.is_public_boat(p_boat_id uuid, p_owner_id uuid) from public, anon, authenticated;

revoke all on function public.leave_boat_team(target_boat_id uuid) from public, anon, authenticated;

revoke all on function public.log_event_update() from public, anon, authenticated;

revoke all on function public.mark_listing_facts_changed() from public, anon, authenticated;

revoke all on function public.notify_event_cancelled() from public, anon, authenticated;

revoke all on function public.owner_soft_delete_ad(p_ad_id uuid) from public, anon, authenticated;

revoke all on function public.owns_ad(p_ad_id uuid) from public, anon, authenticated;

revoke all on function public.owns_boat(p_boat_id uuid) from public, anon, authenticated;

revoke all on function public.owns_event(p_event_id uuid) from public, anon, authenticated;

revoke all on function public.prevent_ad_reactivation_by_user() from public, anon, authenticated;

revoke all on function public.prevent_admin_managed_user_fields() from public, anon, authenticated;

revoke all on function public.prevent_owner_application() from public, anon, authenticated;

revoke all on function public.prevent_soft_delete_by_user() from public, anon, authenticated;

revoke all on function public.prevent_user_identity_change() from public, anon, authenticated;

revoke all on function public.remember_listing_facts() from public, anon, authenticated;

revoke all on function public.revoke_application_contact(p_application_id uuid, p_event_id uuid) from public, anon, authenticated;

revoke all on function public.set_ad_deletion_reason() from public, anon, authenticated;

revoke all on function public.set_admin_user_email_snapshot() from public, anon, authenticated;

revoke all on function public.set_application_decided_at() from public, anon, authenticated;

revoke all on function public.set_own_profile_identity() from public, anon, authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;

revoke all on function public.sync_admin_user_email_snapshot() from public, anon, authenticated;

revoke all on function public.sync_event_listings() from public, anon, authenticated;

revoke all on function public.sync_user_email_change() from public, anon, authenticated;

revoke all on function public.track_event_withdrawal() from public, anon, authenticated;

grant execute on function public.add_event_owner_as_attendee() to anon;

grant execute on function public.add_event_owner_as_attendee() to authenticated;

grant execute on function public.add_event_owner_as_attendee() to public;

grant execute on function public.can_manage_event(p_event_id uuid) to anon;

grant execute on function public.can_manage_event(p_event_id uuid) to authenticated;

grant execute on function public.enforce_application_limit() to anon;

grant execute on function public.enforce_application_limit() to authenticated;

grant execute on function public.enforce_application_limit() to public;

grant execute on function public.handle_team_member_removed() to anon;

grant execute on function public.handle_team_member_removed() to authenticated;

grant execute on function public.handle_team_member_removed() to public;

grant execute on function public.is_active_boat_team_member(p_boat_id uuid) to anon;

grant execute on function public.is_active_boat_team_member(p_boat_id uuid) to authenticated;

grant execute on function public.is_active_user() to authenticated;

grant execute on function public.is_admin() to authenticated;

grant execute on function public.is_applicant_to_owned_ad(p_profile_user_id uuid) to anon;

grant execute on function public.is_applicant_to_owned_ad(p_profile_user_id uuid) to authenticated;

grant execute on function public.is_event_attendee(p_event_id uuid) to anon;

grant execute on function public.is_event_attendee(p_event_id uuid) to authenticated;

grant execute on function public.is_member_of_owned_boat(p_profile_user_id uuid) to anon;

grant execute on function public.is_member_of_owned_boat(p_profile_user_id uuid) to authenticated;

grant execute on function public.is_public_boat(p_boat_id uuid, p_owner_id uuid) to anon;

grant execute on function public.is_public_boat(p_boat_id uuid, p_owner_id uuid) to authenticated;

grant execute on function public.leave_boat_team(target_boat_id uuid) to authenticated;

grant execute on function public.mark_listing_facts_changed() to anon;

grant execute on function public.mark_listing_facts_changed() to authenticated;

grant execute on function public.mark_listing_facts_changed() to public;

grant execute on function public.notify_event_cancelled() to anon;

grant execute on function public.notify_event_cancelled() to authenticated;

grant execute on function public.notify_event_cancelled() to public;

grant execute on function public.owner_soft_delete_ad(p_ad_id uuid) to authenticated;

grant execute on function public.owns_ad(p_ad_id uuid) to anon;

grant execute on function public.owns_ad(p_ad_id uuid) to authenticated;

grant execute on function public.owns_boat(p_boat_id uuid) to anon;

grant execute on function public.owns_boat(p_boat_id uuid) to authenticated;

grant execute on function public.owns_event(p_event_id uuid) to authenticated;

grant execute on function public.prevent_ad_reactivation_by_user() to anon;

grant execute on function public.prevent_ad_reactivation_by_user() to authenticated;

grant execute on function public.prevent_ad_reactivation_by_user() to public;

grant execute on function public.prevent_owner_application() to anon;

grant execute on function public.prevent_owner_application() to authenticated;

grant execute on function public.prevent_owner_application() to public;

grant execute on function public.prevent_user_identity_change() to anon;

grant execute on function public.prevent_user_identity_change() to authenticated;

grant execute on function public.revoke_application_contact(p_application_id uuid, p_event_id uuid) to authenticated;

grant execute on function public.set_application_decided_at() to anon;

grant execute on function public.set_application_decided_at() to authenticated;

grant execute on function public.set_application_decided_at() to public;

grant execute on function public.set_updated_at() to anon;

grant execute on function public.set_updated_at() to authenticated;

grant execute on function public.set_updated_at() to public;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('avatars', 'avatars', 't', 5242880, '{image/webp,image/jpeg,image/png}'::text[]) on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('boats', 'boats', 't', 5242880, '{image/webp,image/jpeg,image/png}'::text[]) on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('mentesek', 'mentesek', 'f', null, null) on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('versenynaptar', 'versenynaptar', 'f', null, null) on conflict (id) do nothing;  