DROP POLICY IF EXISTS "Authenticated can read cron runs" ON public.cron_runs;
REVOKE SELECT ON public.cron_runs FROM authenticated;
GRANT ALL ON public.cron_runs TO service_role;