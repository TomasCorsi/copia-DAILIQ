
CREATE TABLE public.event_checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  text text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX event_checklist_items_event_idx ON public.event_checklist_items(event_id, position);
CREATE INDEX event_checklist_items_user_idx ON public.event_checklist_items(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_checklist_items TO authenticated;
GRANT ALL ON public.event_checklist_items TO service_role;

ALTER TABLE public.event_checklist_items ENABLE ROW LEVEL SECURITY;

-- Owner: full access
CREATE POLICY "Owner manages own checklist"
ON public.event_checklist_items
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Partner: read items of events shared with them
CREATE POLICY "Partner reads shared event checklist"
ON public.event_checklist_items
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = event_checklist_items.event_id
      AND e.shared_with_partner = true
      AND public.get_partner_id(auth.uid()) = e.created_by
  )
);

-- Partner: toggle done on shared event items
CREATE POLICY "Partner toggles shared event checklist"
ON public.event_checklist_items
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = event_checklist_items.event_id
      AND e.shared_with_partner = true
      AND public.get_partner_id(auth.uid()) = e.created_by
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = event_checklist_items.event_id
      AND e.shared_with_partner = true
      AND public.get_partner_id(auth.uid()) = e.created_by
  )
);

CREATE TRIGGER set_event_checklist_items_updated_at
BEFORE UPDATE ON public.event_checklist_items
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER PUBLICATION supabase_realtime ADD TABLE public.event_checklist_items;
