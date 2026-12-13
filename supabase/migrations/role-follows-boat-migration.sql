-- A fiók szerepe (users.role) a hajót követi (2026-12-13).
-- Aki hajót vesz fel, kapitány ('skipper') lesz; akinek az utolsó hajója is megszűnik, újra matróz ('mancsaft').
-- A tapasztalati szint (users.level) érintetlen marad. A felület eddig is a hajótulajdon szerint döntött,
-- így a szerep címke (ügyfélszolgálati agent, admin), és nem lehet ellentmondásban a hajóval.
-- A felhasználó a szerepét közvetlenül továbbra sem írhatja át: a védő trigger csak a hajó triggerének
-- belső írását engedi át (pg_trigger_depth() > 1; egy közvetlen UPDATE-nél a mélység 1).
-- Többször is futtatható.

CREATE OR REPLACE FUNCTION public.prevent_user_identity_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL
    AND (
      NEW.email IS DISTINCT FROM OLD.email
      OR (NEW.role IS DISTINCT FROM OLD.role AND pg_trigger_depth() <= 1)
    ) THEN
    RAISE EXCEPTION 'A felhasználó email-címe és szerepköre nem módosítható közvetlenül.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_owner_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  owner_id uuid;
BEGIN
  -- Az új tulajdonos kapitány lesz, ha él a hajója.
  IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.is_deleted IS NOT TRUE THEN
    UPDATE public.users
    SET role = 'skipper'
    WHERE id = NEW.user_id AND role IS DISTINCT FROM 'skipper';
  END IF;

  -- A korábbi (vagy törölt hajójú) tulajdonos matróz lesz, ha nem maradt élő hajója.
  IF TG_OP = 'DELETE' THEN
    owner_id := OLD.user_id;
  ELSIF TG_OP = 'UPDATE' AND (NEW.is_deleted IS TRUE OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
    owner_id := OLD.user_id;
  END IF;

  IF owner_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.boats AS boat
    WHERE boat.user_id = owner_id AND boat.is_deleted IS NOT TRUE
  ) THEN
    UPDATE public.users
    SET role = 'mancsaft'
    WHERE id = owner_id AND role = 'skipper';
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_owner_role() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS boats_sync_owner_role ON public.boats;
CREATE TRIGGER boats_sync_owner_role
AFTER INSERT OR DELETE OR UPDATE OF user_id, is_deleted ON public.boats
FOR EACH ROW
EXECUTE FUNCTION public.sync_owner_role();

-- Egyszeri igazítás: akinek most is van élő hajója, kapitány. (Fordítva nem igazítunk: aki kapitányként
-- regisztrált, de a hajóját még nem vette fel, kapitány marad, amíg fel nem veszi.)
UPDATE public.users AS account
SET role = 'skipper'
WHERE account.role IS DISTINCT FROM 'skipper'
  AND EXISTS (
    SELECT 1 FROM public.boats AS boat
    WHERE boat.user_id = account.id AND boat.is_deleted IS NOT TRUE
  );
