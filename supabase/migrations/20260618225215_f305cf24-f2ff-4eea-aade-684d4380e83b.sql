
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notif_permission TEXT,
  ADD COLUMN IF NOT EXISTS last_push_sent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.cron_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_name TEXT NOT NULL,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  payload JSONB
);
CREATE INDEX IF NOT EXISTS cron_runs_job_ran_idx ON public.cron_runs (job_name, ran_at DESC);

GRANT SELECT ON public.cron_runs TO authenticated;
GRANT ALL ON public.cron_runs TO service_role;

ALTER TABLE public.cron_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read cron runs"
  ON public.cron_runs FOR SELECT
  TO authenticated
  USING (true);
