-- E-mail-cím módosítása: a megerősített új címet a profil, a csapattagság, a függő meghívók, a kiadott
-- kapitányi elérhetőség és a visszajelzések válaszcíme is követi. Az admin_users pillanatképét az admin-users-migration.sql triggere viszi.
-- Többször is futtatható.

CREATE OR REPLACE FUNCTION public.sync_user_email_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.sync_user_email_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_user_email_change ON auth.users;
CREATE TRIGGER sync_user_email_change
AFTER UPDATE OF email ON auth.users
FOR EACH ROW
WHEN (OLD.email IS DISTINCT FROM NEW.email)
EXECUTE FUNCTION public.sync_user_email_change();
