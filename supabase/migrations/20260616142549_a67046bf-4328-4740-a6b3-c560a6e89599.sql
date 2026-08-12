
-- 1. Profiles: replace permissive read policy
DROP POLICY IF EXISTS profiles_read_all ON public.profiles;
CREATE POLICY profiles_read_own_and_partner ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR id = public.get_partner_id(auth.uid())
  );

-- 2. Finance categories: allow partner read
DROP POLICY IF EXISTS finance_cat_own ON public.finance_categories;
CREATE POLICY finance_cat_rw_own ON public.finance_categories
  FOR ALL TO authenticated
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_cat_read_partner ON public.finance_categories
  FOR SELECT TO authenticated
  USING (created_by = public.get_partner_id(auth.uid()));

-- 3. Finance monthly summaries: per-user uniqueness
ALTER TABLE public.finance_monthly_summaries
  DROP CONSTRAINT IF EXISTS finance_monthly_summaries_month_key;
-- Remove rows without an owner (legacy aggregate rows leaked across users).
DELETE FROM public.finance_monthly_summaries WHERE created_by IS NULL;
ALTER TABLE public.finance_monthly_summaries
  ALTER COLUMN created_by SET NOT NULL;
ALTER TABLE public.finance_monthly_summaries
  ADD CONSTRAINT finance_monthly_summaries_month_user_key UNIQUE (month, created_by);
