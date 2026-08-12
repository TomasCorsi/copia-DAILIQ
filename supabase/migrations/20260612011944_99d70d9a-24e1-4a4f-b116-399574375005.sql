DROP POLICY IF EXISTS "no client reads whitelist" ON public.allowed_emails;
CREATE POLICY "no client reads whitelist"
ON public.allowed_emails
FOR SELECT
TO authenticated
USING (false);