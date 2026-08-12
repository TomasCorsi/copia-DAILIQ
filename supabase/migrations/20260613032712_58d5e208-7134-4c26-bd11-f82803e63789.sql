
-- Replace `USING (true)` / `WITH CHECK (true)` on finance_* tables with the allowlist gate.
-- This app is a private 2-person shared workspace (allowlisted couple); finances are
-- intentionally shared between them, but we should not leave policies wide-open as `true`.

-- finance_transactions
DROP POLICY IF EXISTS "auth read tx" ON public.finance_transactions;
DROP POLICY IF EXISTS "auth write tx" ON public.finance_transactions;
CREATE POLICY "allowed read tx" ON public.finance_transactions
  FOR SELECT TO authenticated USING (app_private.is_allowed_user());
CREATE POLICY "allowed write tx" ON public.finance_transactions
  FOR ALL TO authenticated
  USING (app_private.is_allowed_user())
  WITH CHECK (app_private.is_allowed_user());

-- finance_debts
DROP POLICY IF EXISTS "auth read debts" ON public.finance_debts;
DROP POLICY IF EXISTS "auth write debts" ON public.finance_debts;
CREATE POLICY "allowed read debts" ON public.finance_debts
  FOR SELECT TO authenticated USING (app_private.is_allowed_user());
CREATE POLICY "allowed write debts" ON public.finance_debts
  FOR ALL TO authenticated
  USING (app_private.is_allowed_user())
  WITH CHECK (app_private.is_allowed_user());

-- finance_savings_goals
DROP POLICY IF EXISTS "auth read goals" ON public.finance_savings_goals;
DROP POLICY IF EXISTS "auth write goals" ON public.finance_savings_goals;
CREATE POLICY "allowed read savings goals" ON public.finance_savings_goals
  FOR SELECT TO authenticated USING (app_private.is_allowed_user());
CREATE POLICY "allowed write savings goals" ON public.finance_savings_goals
  FOR ALL TO authenticated
  USING (app_private.is_allowed_user())
  WITH CHECK (app_private.is_allowed_user());

-- finance_budgets
DROP POLICY IF EXISTS "auth read budgets" ON public.finance_budgets;
DROP POLICY IF EXISTS "auth write budgets" ON public.finance_budgets;
CREATE POLICY "allowed read budgets" ON public.finance_budgets
  FOR SELECT TO authenticated USING (app_private.is_allowed_user());
CREATE POLICY "allowed write budgets" ON public.finance_budgets
  FOR ALL TO authenticated
  USING (app_private.is_allowed_user())
  WITH CHECK (app_private.is_allowed_user());

-- finance_monthly_summaries
DROP POLICY IF EXISTS "auth read summaries" ON public.finance_monthly_summaries;
DROP POLICY IF EXISTS "auth write summaries" ON public.finance_monthly_summaries;
CREATE POLICY "allowed read summaries" ON public.finance_monthly_summaries
  FOR SELECT TO authenticated USING (app_private.is_allowed_user());
CREATE POLICY "allowed write summaries" ON public.finance_monthly_summaries
  FOR ALL TO authenticated
  USING (app_private.is_allowed_user())
  WITH CHECK (app_private.is_allowed_user());

-- finance_categories
DROP POLICY IF EXISTS "auth read categories" ON public.finance_categories;
DROP POLICY IF EXISTS "auth write categories" ON public.finance_categories;
CREATE POLICY "allowed read categories" ON public.finance_categories
  FOR SELECT TO authenticated USING (app_private.is_allowed_user());
CREATE POLICY "allowed write categories" ON public.finance_categories
  FOR ALL TO authenticated
  USING (app_private.is_allowed_user())
  WITH CHECK (app_private.is_allowed_user());
