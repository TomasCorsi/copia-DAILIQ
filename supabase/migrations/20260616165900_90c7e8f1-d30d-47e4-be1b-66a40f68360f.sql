
-- Tighten partner read on finance_categories: only categories referenced by a shared item
DROP POLICY IF EXISTS finance_cat_read_partner ON public.finance_categories;

CREATE POLICY finance_cat_read_partner
ON public.finance_categories
FOR SELECT
TO authenticated
USING (
  created_by = public.get_partner_id(auth.uid())
  AND (
    EXISTS (
      SELECT 1 FROM public.finance_transactions t
      WHERE t.category_id = finance_categories.id AND t.shared_with_partner = true
    )
    OR EXISTS (
      SELECT 1 FROM public.finance_recurring r
      WHERE r.category_id = finance_categories.id AND r.shared_with_partner = true
    )
    OR EXISTS (
      SELECT 1 FROM public.finance_budgets b
      WHERE b.category_id = finance_categories.id AND b.shared_with_partner = true
    )
  )
);

-- Allow invitee / inviter to read invitation rows under RLS (token lookup or own row)
DROP POLICY IF EXISTS couple_invitations_read_self ON public.couple_invitations;

CREATE POLICY couple_invitations_read_self
ON public.couple_invitations
FOR SELECT
TO authenticated
USING (
  inviter_id = auth.uid()
  OR accepted_by = auth.uid()
);
