
-- 1) Categorías
CREATE TABLE public.finance_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('expense','income')),
  emoji TEXT,
  color TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_categories TO authenticated;
GRANT ALL ON public.finance_categories TO service_role;
ALTER TABLE public.finance_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read categories" ON public.finance_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write categories" ON public.finance_categories FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 2) Transacciones
CREATE TABLE public.finance_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  occurred_on DATE NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  kind TEXT NOT NULL CHECK (kind IN ('expense','income')),
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  category_id UUID REFERENCES public.finance_categories(id) ON DELETE SET NULL,
  note TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_transactions TO authenticated;
GRANT ALL ON public.finance_transactions TO service_role;
ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read tx" ON public.finance_transactions FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write tx" ON public.finance_transactions FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE INDEX finance_tx_occurred_idx ON public.finance_transactions(occurred_on DESC);
CREATE INDEX finance_tx_category_idx ON public.finance_transactions(category_id);
CREATE TRIGGER finance_tx_updated BEFORE UPDATE ON public.finance_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3) Presupuestos mensuales
CREATE TABLE public.finance_budgets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id UUID NOT NULL REFERENCES public.finance_categories(id) ON DELETE CASCADE,
  month DATE NOT NULL,
  amount_cents BIGINT NOT NULL CHECK (amount_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(category_id, month)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_budgets TO authenticated;
GRANT ALL ON public.finance_budgets TO service_role;
ALTER TABLE public.finance_budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read budgets" ON public.finance_budgets FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write budgets" ON public.finance_budgets FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER finance_budgets_updated BEFORE UPDATE ON public.finance_budgets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4) Metas de ahorro
CREATE TABLE public.finance_savings_goals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT,
  target_cents BIGINT NOT NULL CHECK (target_cents > 0),
  current_cents BIGINT NOT NULL DEFAULT 0 CHECK (current_cents >= 0),
  target_date DATE,
  completed_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_savings_goals TO authenticated;
GRANT ALL ON public.finance_savings_goals TO service_role;
ALTER TABLE public.finance_savings_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read goals" ON public.finance_savings_goals FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write goals" ON public.finance_savings_goals FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER finance_goals_updated BEFORE UPDATE ON public.finance_savings_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5) Deudas
CREATE TABLE public.finance_debts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  total_cents BIGINT NOT NULL CHECK (total_cents > 0),
  paid_cents BIGINT NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
  installments_total INT,
  installments_paid INT NOT NULL DEFAULT 0,
  next_due_on DATE,
  note TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_debts TO authenticated;
GRANT ALL ON public.finance_debts TO service_role;
ALTER TABLE public.finance_debts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read debts" ON public.finance_debts FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write debts" ON public.finance_debts FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER finance_debts_updated BEFORE UPDATE ON public.finance_debts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6) Resúmenes mensuales (IA)
CREATE TABLE public.finance_monthly_summaries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  month DATE NOT NULL UNIQUE,
  summary TEXT NOT NULL,
  highlights JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_monthly_summaries TO authenticated;
GRANT ALL ON public.finance_monthly_summaries TO service_role;
ALTER TABLE public.finance_monthly_summaries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read summaries" ON public.finance_monthly_summaries FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth write summaries" ON public.finance_monthly_summaries FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Seed de categorías
INSERT INTO public.finance_categories (name, kind, emoji, color, sort_order) VALUES
  ('Comida', 'expense', '🍽️', '#F4B183', 10),
  ('Supermercado', 'expense', '🛒', '#F8CBAD', 20),
  ('Transporte', 'expense', '🚌', '#9DC3E6', 30),
  ('Hogar', 'expense', '🏠', '#C5E0B4', 40),
  ('Servicios', 'expense', '💡', '#FFE699', 50),
  ('Salud', 'expense', '💊', '#F4CCCC', 60),
  ('Ocio', 'expense', '🎉', '#D9D2E9', 70),
  ('Educación', 'expense', '📚', '#B4A7D6', 80),
  ('Ropa', 'expense', '👕', '#EAD1DC', 90),
  ('Otros gastos', 'expense', '💸', '#D9D9D9', 100),
  ('Sueldo', 'income', '💰', '#A9D08E', 200),
  ('Freelance', 'income', '🧑‍💻', '#B4C7E7', 210),
  ('Otros ingresos', 'income', '✨', '#FFD966', 220);

-- Cron: día 1 de cada mes a las 6 AM UTC, genera resumen del mes anterior
SELECT cron.schedule(
  'generate-monthly-finance-summary',
  '0 6 1 * *',
  $$
  SELECT net.http_post(
    url := 'https://project--76729346-be49-41c4-afd0-d941e60f789d.lovable.app/api/public/hooks/generate-monthly-finance-summary',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
