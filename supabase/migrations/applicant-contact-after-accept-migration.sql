-- A jelentkező elérhetősége a kapitánynak csak elfogadás után (2026-12-22; ÁSZF 5. pont, adatkezelési tájékoztató 4. pont).
--
-- A users_select_self_or_related és a boat_event_attendees_insert_related szabály ezt a függvényt használja: a kapitány
-- csak az elfogadott jelentkező profilsorát olvashatja, és csak őt veheti fel az eseményére. A többi jelentkező nevét,
-- képét, életkorát, szintjét és üzenetét az /api/applications/applicants végpont adja (lib/applicants.ts).
-- Sorrend: előbb a kód legyen kint, utána ez. Többször is futtatható.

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
