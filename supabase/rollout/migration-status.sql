-- Melyik migráció futott már le ezen az adatbázison?
--
-- Futtasd a Supabase SQL Editorban. Csak olvas, semmit nem módosít. Minden sor egy migrációs fájl (supabase/migrations/) a
-- futtatási sorrendben. Ahol a "megvan" értéke false, azt a fájlt kell lefuttatni, fentről lefelé haladva.
-- Ahol null, az a fájl külön nem ellenőrizhető, de bármikor biztonságosan újra lefuttatható.
--
-- Az archive-migration.sql nincs a listán: a data-consistency-migration.sql teljesen lefedi, és az
-- archive nem futtatható kétszer. A supabase/admin/delete-user-by-email.sql nem migráció, hanem egy felhasználó
-- törlésére szolgáló segédszkript.

with checks (sorrend, migracio, ellenorzes, megvan) as (
  values
    (1, 'data-consistency-migration.sql', 'ads.is_active oszlop és idx_users_role index',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ads' and column_name = 'is_active')
      and to_regclass('public.idx_users_role') is not null),
    (2, 'test-feedback-migration.sql', 'test_feedback tábla',
      to_regclass('public.test_feedback') is not null),
    (3, 'application-message-migration.sql', 'applications.message oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'applications' and column_name = 'message')),
    (4, 'team-membership-migration.sql', 'boat_team_members és boat_team_invitations tábla',
      to_regclass('public.boat_team_members') is not null and to_regclass('public.boat_team_invitations') is not null),
    (5, 'boat-events-migration.sql', 'boat_events tábla',
      to_regclass('public.boat_events') is not null),
    (6, 'event-attendees-migration.sql', 'boat_event_attendees tábla',
      to_regclass('public.boat_event_attendees') is not null),
    (7, 'soft-delete-listings-migration.sql', 'ads.is_deleted oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ads' and column_name = 'is_deleted')),
    (8, 'application-contact-sharing-migration.sql', 'applications.captain_contact_shared_at oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'applications' and column_name = 'captain_contact_shared_at')),
    (9, 'listing-event-link-migration.sql', 'ads.event_id oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ads' and column_name = 'event_id')),
    (10, 'team-invitation-display-name-migration.sql', 'csak függvénycsere, mindig újrafuttatható',
      null::boolean),
    (11, 'event-attendee-unset-status-migration.sql', 'a résztvevő állapota lehet "unset"',
      exists (select 1 from pg_constraint where conname = 'boat_event_attendees_status_check' and pg_get_constraintdef(oid) like '%unset%')),
    (12, 'user-profile-level-migration.sql', 'users.level oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'users' and column_name = 'level')),
    (13, 'revoke-application-contact-migration.sql', 'revoke_application_contact függvény',
      exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'revoke_application_contact')),
    (14, 'prevent-owner-applications-migration.sql', 'prevent_owner_application trigger',
      exists (select 1 from pg_trigger where tgname = 'prevent_owner_application' and not tgisinternal)),
    (15, 'captain-event-auto-attendee-migration.sql', 'boat_event_owner_auto_attendee trigger',
      exists (select 1 from pg_trigger where tgname = 'boat_event_owner_auto_attendee' and not tgisinternal)),
    (16, 'application-limit-migration.sql', 'ads.max_applicants oszlop és enforce_application_limit trigger',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ads' and column_name = 'max_applicants')
      and exists (select 1 from pg_trigger where tgname = 'enforce_application_limit' and not tgisinternal)),
    (17, 'listing-image-focus-migration.sql', 'ads.image_focus_x oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ads' and column_name = 'image_focus_x')),
    (18, 'boat-original-image-migration.sql', 'boats.original_image_url oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'boats' and column_name = 'original_image_url')),
    (19, 'rls-security-migration.sql', 'owns_boat függvény és users_select_self_or_related szabály',
      exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'owns_boat')
      and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'users' and policyname = 'users_select_self_or_related')),
    (20, 'admin-users-migration.sql', 'admin_users tábla és is_admin függvény',
      to_regclass('public.admin_users') is not null
      and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'is_admin')),
    (21, 'admin-platform-migration.sql', 'is_active_user függvény és users.is_banned oszlop (az új kód enélkül nem működik)',
      exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'is_active_user')
      and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'users' and column_name = 'is_banned')),
    (22, 'ad-reports-migration.sql', 'ad_reports tábla',
      to_regclass('public.ad_reports') is not null),
    (23, 'owner-delete-listing-migration.sql', 'owner_soft_delete_ad függvény',
      exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'owner_soft_delete_ad')),
    (24, 'ad-report-review-migration.sql', 'ad_reports.evaluation_status oszlop és admin_review_ad_report függvény',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ad_reports' and column_name = 'evaluation_status')
      and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_review_ad_report')),
    (25, 'boats-insert-rls-migration.sql', 'csak szabálycsere, mindig újrafuttatható',
      null::boolean),
    (26, 'boats-select-returning-rls-migration.sql', 'a boats_select_visible szabály az is_public_boat függvényt használja',
      exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'boats' and policyname = 'boats_select_visible' and qual like '%is_public_boat%')),
    (27, 'admin-listing-report-reasons-migration.sql', 'ads.deletion_reason oszlop és admin_user_listing_report_metrics függvény',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ads' and column_name = 'deletion_reason')
      and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_user_listing_report_metrics')),
    (28, 'application-captain-notified-migration.sql', 'applications.captain_notified_at oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'applications' and column_name = 'captain_notified_at')),
    (29, 'crew-roles-migration.sql', 'ads.crew_needed oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ads' and column_name = 'crew_needed')),
    (30, 'notifications-seen-migration.sql', 'users.notifications_seen_at oszlop',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'users' and column_name = 'notifications_seen_at')),
    (31, 'application-decided-at-migration.sql', 'applications.decided_at oszlop és applications_set_decided_at trigger',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'applications' and column_name = 'decided_at')
      and exists (select 1 from pg_trigger where tgname = 'applications_set_decided_at' and not tgisinternal)),
    (32, 'crew-notices-migration.sql', 'crew_notices tábla, lemondás- és eltávolítás-trigger',
      to_regclass('public.crew_notices') is not null
      and exists (select 1 from pg_trigger where tgname = 'boat_events_notify_cancelled' and not tgisinternal)
      and exists (select 1 from pg_trigger where tgname = 'boat_team_members_handle_removed' and not tgisinternal)),
    (33, 'team-leave-migration.sql', 'leave_boat_team függvény és a "member-left" értesítéstípus',
      exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'leave_boat_team')
      and exists (select 1 from pg_constraint where conname = 'crew_notices_kind_check' and pg_get_constraintdef(oid) like '%member-left%')),
    (34, 'team-invitation-grants-migration.sql', 'a meghívó-függvényeket csak a szerver hívhatja',
      not exists (
        select 1
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and p.proname in ('create_boat_team_invitation', 'accept_boat_team_invitation')
          and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
      )),
    (35, 'email-log-migration.sql', 'email_log tábla (napi levélkeret)',
      to_regclass('public.email_log') is not null),
    (36, 'access-rules-migration.sql', 'owns_event függvény, egy jelentkezés hirdetésenként, képfeltöltési korlát',
      exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'owns_event')
      and to_regclass('public.applications_one_per_user_per_ad_idx') is not null
      and not exists (select 1 from storage.buckets where id in ('avatars', 'boats') and file_size_limit is null)),
    (37, 'team-links-and-mail-migration.sql', 'találkozó időpontja, meghívó link, levelek a csapatnak (az új kód enélkül nem működik)',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'boat_events' and column_name = 'meeting_time')
      and to_regclass('public.event_updates') is not null
      and to_regclass('public.boat_join_requests') is not null
      and exists (select 1 from pg_trigger where tgname = 'boat_events_log_deleted' and not tgisinternal)
      and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'approve_boat_join_request')),
    (38, 'error-log-migration.sql', 'app_errors tábla (hibanapló)',
      to_regclass('public.app_errors') is not null),
    (39, 'event-withdrawals-migration.sql', 'event_withdrawals tábla és trigger (levél a kapitánynak a lemondásokról)',
      to_regclass('public.event_withdrawals') is not null
      and exists (select 1 from pg_trigger where tgname = 'boat_event_attendees_track_withdrawal' and not tgisinternal)),
    (40, 'listing-follows-event-migration.sql', 'a hirdetés követi az eseményét, levél a jelentkezőknek (az új kód enélkül nem működik)',
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ads' and column_name = 'cancelled_at')
      and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'applications' and column_name = 'known_facts')
      and exists (select 1 from pg_trigger where tgname = 'boat_events_close_listings' and not tgisinternal)),
    (41, 'support-tickets-migration.sql', 'support_tickets tábla (ügyfélszolgálat: Claude válaszvázlatai, az új kód enélkül nem működik)',
      to_regclass('public.support_tickets') is not null),
    (42, 'moderation-migration.sql', 'moderation_checks tábla (Claude ellenőrzi a nyilvános szövegeket és képeket, az új kód enélkül nem működik)',
      to_regclass('public.moderation_checks') is not null
      and exists (select 1 from pg_trigger where tgname = 'prevent_ad_reactivation_by_user' and not tgisinternal)),
    (43, 'supabase/marketing-drafts-migration.sql', 'marketing_drafts tábla (Claude heti Facebook-posztvázlatai, admin Marketing rész)',
      to_regclass('public.marketing_drafts') is not null),
    (44, 'role-follows-boat-migration.sql', 'a fiók szerepe a hajót követi (hajófelvételkor kapitány, az utolsó hajó nélkül matróz)',
      exists (select 1 from pg_trigger where tgname = 'boats_sync_owner_role' and not tgisinternal)
      and exists (
        select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'prevent_user_identity_change' and p.prosrc like '%pg_trigger_depth%'
      )),
    (45, 'email-change-sync-migration.sql', 'e-mail-cím módosítása után a profil és a csapatadatok követik (sync_user_email_change trigger)',
      exists (select 1 from pg_trigger where tgname = 'sync_user_email_change' and not tgisinternal)
      and exists (select 1 from pg_proc where proname = 'sync_user_email_change' and prosrc like '%test_feedback%')),
    (46, 'legacy-columns-and-timestamps-migration.sql', 'ads.created_at és applications.created_at timestamptz, az éles régi users/applications oszlopok nélkül',
      (select count(*) from information_schema.columns where table_schema = 'public' and table_name in ('ads', 'applications') and column_name = 'created_at' and data_type = 'timestamp with time zone') = 2
      and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'users' and column_name in ('hashed_password', 'boat_name', 'boat_yardstick', 'updated_at'))),
    (47, 'place-keys-migration.sql', 'place_key a hajó kikötőjén, a hirdetés és az esemény helyszínén (egységes helyszín, szerveroldali trigger)',
      (select count(*) from information_schema.columns where table_schema = 'public' and column_name = 'place_key' and table_name in ('boats', 'ads', 'boat_events')) = 3
      and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'place_key_for')
      and (select count(*) from pg_trigger where tgname in ('boats_set_place_key', 'ads_set_place_key', 'boat_events_set_place_key') and not tgisinternal) = 3),
    (48, 'push-notifications-migration.sql', 'push_devices és push_log tábla, email_preferences.push (push-értesítés a telefonos appban)',
      to_regclass('public.push_devices') is not null
      and to_regclass('public.push_log') is not null
      and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'email_preferences' and column_name = 'push')),
    (49, 'apple-signin-tokens-migration.sql', 'apple_signin_tokens tábla (az Apple-belépés visszavonása fióktörléskor, csak a szerver látja)',
      to_regclass('public.apple_signin_tokens') is not null
      and (select relrowsecurity from pg_class where oid = to_regclass('public.apple_signin_tokens'))
      and not coalesce(has_table_privilege('authenticated', to_regclass('public.apple_signin_tokens'), 'SELECT'), true)),
    (50, 'owner-delete-boat-migration.sql', 'a kapitány törölheti a hajóját, az admin visszaállíthatja (az új kód enélkül nem működik)',
      (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('owner_soft_delete_boat', 'admin_restore_boat')) = 2
      and to_regclass('public.boats_one_live_per_user_idx') is not null
      and not exists (select 1 from pg_constraint where conname = 'boats_user_id_unique')),
    (51, 'applicant-contact-after-accept-migration.sql', 'a kapitány csak az elfogadott jelentkező profilsorát olvashatja (előbb a kód legyen kint, utána ez)',
      exists (
        select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'is_applicant_to_owned_ad' and p.prosrc like '%accepted%'
      ))
)
select sorrend, migracio, megvan, ellenorzes
from checks
order by sorrend;
