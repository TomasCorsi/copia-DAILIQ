CREATE SCHEMA IF NOT EXISTS app_private;

CREATE OR REPLACE FUNCTION app_private.is_allowed_user()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.allowed_emails
    WHERE lower(email) = lower(auth.jwt() ->> 'email')
  );
$$;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA app_private TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_allowed_user() TO authenticated;

DROP POLICY IF EXISTS "manage events" ON public.events;
CREATE POLICY "manage events" ON public.events FOR ALL TO authenticated USING (app_private.is_allowed_user()) WITH CHECK (app_private.is_allowed_user() AND created_by = auth.uid());

DROP POLICY IF EXISTS "manage ministry" ON public.ministry_items;
CREATE POLICY "manage ministry" ON public.ministry_items FOR ALL TO authenticated USING (app_private.is_allowed_user()) WITH CHECK (app_private.is_allowed_user() AND created_by = auth.uid());

DROP POLICY IF EXISTS "allowed read profiles" ON public.profiles;
CREATE POLICY "allowed read profiles" ON public.profiles FOR SELECT TO authenticated USING (app_private.is_allowed_user());

DROP POLICY IF EXISTS "manage routines" ON public.routines;
CREATE POLICY "manage routines" ON public.routines FOR ALL TO authenticated USING (app_private.is_allowed_user()) WITH CHECK (app_private.is_allowed_user() AND created_by = auth.uid());

DROP POLICY IF EXISTS "manage routine ex" ON public.routine_exercises;
CREATE POLICY "manage routine ex" ON public.routine_exercises FOR ALL TO authenticated USING (app_private.is_allowed_user() AND EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_exercises.routine_id AND r.created_by = auth.uid())) WITH CHECK (app_private.is_allowed_user() AND EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_exercises.routine_id AND r.created_by = auth.uid()));

DROP POLICY IF EXISTS "manage tasks" ON public.tasks;
CREATE POLICY "manage tasks" ON public.tasks FOR ALL TO authenticated USING (app_private.is_allowed_user()) WITH CHECK (app_private.is_allowed_user() AND created_by = auth.uid());

DROP POLICY IF EXISTS "manage workouts" ON public.workout_logs;
CREATE POLICY "manage workouts" ON public.workout_logs FOR ALL TO authenticated USING (app_private.is_allowed_user()) WITH CHECK (app_private.is_allowed_user() AND performed_by = auth.uid());

DROP POLICY IF EXISTS "manage sets" ON public.exercise_sets;
CREATE POLICY "manage sets" ON public.exercise_sets FOR ALL TO authenticated USING (app_private.is_allowed_user() AND EXISTS (SELECT 1 FROM public.workout_logs w WHERE w.id = exercise_sets.workout_log_id AND w.performed_by = auth.uid())) WITH CHECK (app_private.is_allowed_user() AND EXISTS (SELECT 1 FROM public.workout_logs w WHERE w.id = exercise_sets.workout_log_id AND w.performed_by = auth.uid()));

REVOKE EXECUTE ON FUNCTION public.is_allowed_user() FROM PUBLIC, anon, authenticated;