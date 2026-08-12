DROP POLICY IF EXISTS "Users manage own disciples" ON public.ministry_disciples;
CREATE POLICY "Users manage own disciples" ON public.ministry_disciples
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);