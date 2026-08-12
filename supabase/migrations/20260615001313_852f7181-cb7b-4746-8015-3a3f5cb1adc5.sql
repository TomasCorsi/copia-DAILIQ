
-- finance_cards
CREATE TABLE public.finance_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  alias text,
  closing_day int NOT NULL CHECK (closing_day BETWEEN 1 AND 31),
  due_day int NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  color text,
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_cards TO authenticated;
GRANT ALL ON public.finance_cards TO service_role;
ALTER TABLE public.finance_cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allowed read cards" ON public.finance_cards FOR SELECT TO authenticated USING (app_private.is_allowed_user());
CREATE POLICY "allowed write cards" ON public.finance_cards FOR ALL TO authenticated USING (app_private.is_allowed_user()) WITH CHECK (app_private.is_allowed_user());
CREATE TRIGGER finance_cards_updated BEFORE UPDATE ON public.finance_cards FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- finance_recurring
CREATE TABLE public.finance_recurring (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('expense','income')),
  amount_cents bigint NOT NULL CHECK (amount_cents > 0),
  category_id uuid REFERENCES public.finance_categories(id) ON DELETE SET NULL,
  card_id uuid REFERENCES public.finance_cards(id) ON DELETE SET NULL,
  day_of_month int NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  starts_on date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  ends_on date,
  active boolean NOT NULL DEFAULT true,
  note text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_recurring TO authenticated;
GRANT ALL ON public.finance_recurring TO service_role;
ALTER TABLE public.finance_recurring ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allowed read recurring" ON public.finance_recurring FOR SELECT TO authenticated USING (app_private.is_allowed_user());
CREATE POLICY "allowed write recurring" ON public.finance_recurring FOR ALL TO authenticated USING (app_private.is_allowed_user()) WITH CHECK (app_private.is_allowed_user());
CREATE TRIGGER finance_recurring_updated BEFORE UPDATE ON public.finance_recurring FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- finance_transactions: nuevas columnas
ALTER TABLE public.finance_transactions
  ADD COLUMN status text NOT NULL DEFAULT 'actual' CHECK (status IN ('actual','planned')),
  ADD COLUMN card_id uuid REFERENCES public.finance_cards(id) ON DELETE SET NULL,
  ADD COLUMN installments_total int CHECK (installments_total IS NULL OR installments_total > 0),
  ADD COLUMN installment_number int CHECK (installment_number IS NULL OR installment_number > 0),
  ADD COLUMN installment_group uuid,
  ADD COLUMN recurring_id uuid REFERENCES public.finance_recurring(id) ON DELETE SET NULL,
  ADD COLUMN recurring_month date;

CREATE INDEX finance_tx_status_idx ON public.finance_transactions (status, occurred_on DESC);
CREATE INDEX finance_tx_card_idx ON public.finance_transactions (card_id, occurred_on);
CREATE INDEX finance_tx_group_idx ON public.finance_transactions (installment_group);
CREATE UNIQUE INDEX finance_tx_recurring_unique ON public.finance_transactions (recurring_id, recurring_month) WHERE recurring_id IS NOT NULL;
