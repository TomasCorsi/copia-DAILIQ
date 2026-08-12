CREATE OR REPLACE FUNCTION public.is_allowed_user()
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.allowed_emails
    WHERE lower(email) = lower(auth.jwt() ->> 'email')
  );
$$;

DROP POLICY IF EXISTS "authenticated read whitelist" ON public.allowed_emails;
REVOKE SELECT ON public.allowed_emails FROM authenticated;

DROP POLICY IF EXISTS "manage routine ex" ON public.routine_exercises;
CREATE POLICY "manage routine ex" ON public.routine_exercises
  FOR ALL TO authenticated
  USING (
    public.is_allowed_user()
    AND EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_exercises.routine_id AND r.created_by = auth.uid())
  )
  WITH CHECK (
    public.is_allowed_user()
    AND EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_exercises.routine_id AND r.created_by = auth.uid())
  );

DROP POLICY IF EXISTS "manage sets" ON public.exercise_sets;
CREATE POLICY "manage sets" ON public.exercise_sets
  FOR ALL TO authenticated
  USING (
    public.is_allowed_user()
    AND EXISTS (SELECT 1 FROM public.workout_logs w WHERE w.id = exercise_sets.workout_log_id AND w.performed_by = auth.uid())
  )
  WITH CHECK (
    public.is_allowed_user()
    AND EXISTS (SELECT 1 FROM public.workout_logs w WHERE w.id = exercise_sets.workout_log_id AND w.performed_by = auth.uid())
  );