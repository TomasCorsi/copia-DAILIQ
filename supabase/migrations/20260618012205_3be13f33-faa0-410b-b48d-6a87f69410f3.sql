
ALTER TABLE public.habit_logs DROP CONSTRAINT IF EXISTS habit_logs_habit_id_date_key;
CREATE UNIQUE INDEX IF NOT EXISTS habit_logs_habit_date_user_key
  ON public.habit_logs (habit_id, date, created_by);

DROP POLICY IF EXISTS habit_logs_insert ON public.habit_logs;
DROP POLICY IF EXISTS habit_logs_update ON public.habit_logs;
DROP POLICY IF EXISTS habit_logs_delete ON public.habit_logs;

CREATE POLICY habit_logs_insert ON public.habit_logs FOR INSERT
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.habits h
      WHERE h.id = habit_logs.habit_id
        AND (
          h.created_by = auth.uid()
          OR (h.is_shared = true AND h.created_by = public.get_partner_id(auth.uid()))
        )
    )
  );

CREATE POLICY habit_logs_update ON public.habit_logs FOR UPDATE
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

CREATE POLICY habit_logs_delete ON public.habit_logs FOR DELETE
  USING (created_by = auth.uid());
