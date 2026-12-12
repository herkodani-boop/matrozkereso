-- Ügyfélszolgálat: minden visszajelzéshez (test_feedback) egy jegy, benne Claude besorolása, összefoglalója, a javasolt
-- teendő és a válaszvázlat (lib/support-agent.ts). A választ az üzemeltető hagyja jóvá és küldi el az admin oldal
-- Ügyfélszolgálat részén. Csak a szerver írja és olvassa; a visszajelzés törlésekor (például fióktörléskor) törlődik.
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  feedback_id uuid NOT NULL UNIQUE REFERENCES public.test_feedback(id) ON DELETE CASCADE,
  -- new: még nincs vázlat; draft: jóváhagyásra vár; sent: a válasz elment; closed: válasz nélkül lezárva.
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'draft', 'sent', 'closed')),
  category text CHECK (category IN ('hiba', 'kerdes', 'otlet', 'dicseret', 'spam', 'egyeb')),
  urgent boolean NOT NULL DEFAULT false,
  summary text,
  operator_note text,
  draft_reply text,
  sent_reply text,
  -- A futás nyoma az utólagos ellenőrzéshez: a hívott eszközök neve és bemenete, a tokenek, egy esetleges hiba.
  agent_log jsonb,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  drafted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS support_tickets_status_created_idx ON public.support_tickets (status, created_at DESC);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.support_tickets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.support_tickets TO service_role;
