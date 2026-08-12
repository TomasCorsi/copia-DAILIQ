
ALTER TABLE public.ministry_profile ADD COLUMN IF NOT EXISTS role text;

CREATE TABLE IF NOT EXISTS public.ministry_disciples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  age_group text,
  phone text,
  notes text,
  started_at date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ministry_disciples TO authenticated;
GRANT ALL ON public.ministry_disciples TO service_role;

ALTER TABLE public.ministry_disciples ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own disciples"
  ON public.ministry_disciples FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS ministry_disciples_user_idx ON public.ministry_disciples(user_id);

CREATE TRIGGER set_ministry_disciples_updated_at
  BEFORE UPDATE ON public.ministry_disciples
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.ministry_items
  ADD COLUMN IF NOT EXISTS event_id uuid REFERENCES public.events(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS disciple_id uuid REFERENCES public.ministry_disciples(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS mood text;

CREATE INDEX IF NOT EXISTS ministry_items_disciple_idx ON public.ministry_items(disciple_id);
CREATE INDEX IF NOT EXISTS ministry_items_event_idx ON public.ministry_items(event_id);
