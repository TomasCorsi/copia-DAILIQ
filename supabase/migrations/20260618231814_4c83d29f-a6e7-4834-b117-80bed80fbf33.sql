
CREATE TABLE IF NOT EXISTS public.push_diagnostics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stage text NOT NULL,
  level text NOT NULL DEFAULT 'info',
  message text,
  user_agent text,
  endpoint text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS push_diagnostics_user_created_idx
  ON public.push_diagnostics (user_id, created_at DESC);

GRANT SELECT, INSERT ON public.push_diagnostics TO authenticated;
GRANT ALL ON public.push_diagnostics TO service_role;

ALTER TABLE public.push_diagnostics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own diagnostics read"
  ON public.push_diagnostics FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "own diagnostics insert"
  ON public.push_diagnostics FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());
