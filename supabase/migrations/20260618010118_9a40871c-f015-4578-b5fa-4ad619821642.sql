DROP POLICY IF EXISTS habits_own ON public.habits;
CREATE POLICY habits_select ON public.habits FOR SELECT
  USING (created_by = auth.uid()
         OR (is_shared = true AND created_by = public.get_partner_id(auth.uid())));
CREATE POLICY habits_insert ON public.habits FOR INSERT
  WITH CHECK (created_by = auth.uid());
CREATE POLICY habits_update ON public.habits FOR UPDATE
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());
CREATE POLICY habits_delete ON public.habits FOR DELETE
  USING (created_by = auth.uid());

DROP POLICY IF EXISTS habit_logs_own ON public.habit_logs;
CREATE POLICY habit_logs_select ON public.habit_logs FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.habits h
                 WHERE h.id = habit_logs.habit_id
                   AND (h.created_by = auth.uid()
                        OR (h.is_shared = true AND h.created_by = public.get_partner_id(auth.uid())))));
CREATE POLICY habit_logs_insert ON public.habit_logs FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.habits h
                      WHERE h.id = habit_logs.habit_id AND h.created_by = auth.uid()));
CREATE POLICY habit_logs_update ON public.habit_logs FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.habits h
                 WHERE h.id = habit_logs.habit_id AND h.created_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.habits h
                      WHERE h.id = habit_logs.habit_id AND h.created_by = auth.uid()));
CREATE POLICY habit_logs_delete ON public.habit_logs FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.habits h
                 WHERE h.id = habit_logs.habit_id AND h.created_by = auth.uid()));