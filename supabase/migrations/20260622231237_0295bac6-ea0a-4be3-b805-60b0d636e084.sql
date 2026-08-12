ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS purchase_date date;
UPDATE public.finance_transactions SET purchase_date = occurred_on WHERE purchase_date IS NULL AND card_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS finance_transactions_installment_group_idx ON public.finance_transactions(installment_group);