
-- ============================================================
-- 1) ABRIR EL REGISTRO
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, avatar_url)
  VALUES (
    NEW.id, NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    display_name = COALESCE(public.profiles.display_name, EXCLUDED.display_name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url);
  RETURN NEW;
END; $$;

-- ============================================================
-- 2) PAREJAS: tablas, helpers
-- ============================================================
CREATE TABLE public.couples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_b UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (user_a <> user_b)
);
CREATE UNIQUE INDEX couples_user_a_unique ON public.couples(user_a);
CREATE UNIQUE INDEX couples_user_b_unique ON public.couples(user_b);
CREATE UNIQUE INDEX couples_pair_unique ON public.couples(LEAST(user_a, user_b), GREATEST(user_a, user_b));
GRANT SELECT, INSERT, DELETE ON public.couples TO authenticated;
GRANT ALL ON public.couples TO service_role;
ALTER TABLE public.couples ENABLE ROW LEVEL SECURITY;
CREATE POLICY couples_read_own ON public.couples FOR SELECT TO authenticated
  USING (auth.uid() = user_a OR auth.uid() = user_b);
CREATE POLICY couples_delete_own ON public.couples FOR DELETE TO authenticated
  USING (auth.uid() = user_a OR auth.uid() = user_b);
-- Inserts only via SECURITY DEFINER server fn (acceptCoupleInvitation) — no INSERT policy

CREATE TABLE public.couple_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX couple_invitations_inviter_idx ON public.couple_invitations(inviter_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.couple_invitations TO authenticated;
GRANT ALL ON public.couple_invitations TO service_role;
ALTER TABLE public.couple_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY couple_inv_owner_all ON public.couple_invitations FOR ALL TO authenticated
  USING (inviter_id = auth.uid()) WITH CHECK (inviter_id = auth.uid());

CREATE TABLE public.couple_share_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  share_calendar BOOLEAN NOT NULL DEFAULT false,
  share_finance BOOLEAN NOT NULL DEFAULT false,
  share_goals BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.couple_share_settings TO authenticated;
GRANT ALL ON public.couple_share_settings TO service_role;
ALTER TABLE public.couple_share_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY share_settings_own ON public.couple_share_settings FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.get_partner_id(uid UUID)
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN user_a = uid THEN user_b ELSE user_a END
  FROM public.couples
  WHERE user_a = uid OR user_b = uid
  LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.get_partner_id(UUID) TO authenticated;

-- ============================================================
-- 3) Columna shared_with_partner en tablas compartibles
-- ============================================================
ALTER TABLE public.events                 ADD COLUMN IF NOT EXISTS shared_with_partner BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.goals                  ADD COLUMN IF NOT EXISTS shared_with_partner BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.finance_transactions   ADD COLUMN IF NOT EXISTS shared_with_partner BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.finance_recurring      ADD COLUMN IF NOT EXISTS shared_with_partner BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.finance_cards          ADD COLUMN IF NOT EXISTS shared_with_partner BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.finance_debts          ADD COLUMN IF NOT EXISTS shared_with_partner BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.finance_savings_goals  ADD COLUMN IF NOT EXISTS shared_with_partner BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.finance_budgets        ADD COLUMN IF NOT EXISTS shared_with_partner BOOLEAN NOT NULL DEFAULT false;

-- ============================================================
-- 4) Asignar dueño a tablas de finanzas que no lo tenían
-- ============================================================
ALTER TABLE public.finance_categories         ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.finance_budgets            ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.finance_monthly_summaries  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Asignar datos existentes al primer perfil (única opción razonable; en datasets vacíos no hace nada)
DO $$
DECLARE first_uid UUID;
BEGIN
  SELECT id INTO first_uid FROM public.profiles ORDER BY created_at ASC LIMIT 1;
  IF first_uid IS NOT NULL THEN
    UPDATE public.finance_categories         SET created_by = first_uid WHERE created_by IS NULL;
    UPDATE public.finance_budgets            SET created_by = first_uid WHERE created_by IS NULL;
    UPDATE public.finance_monthly_summaries  SET created_by = first_uid WHERE created_by IS NULL;
  END IF;
END $$;

-- ============================================================
-- 5) DROP de todas las políticas existentes basadas en is_allowed_user
-- ============================================================
DROP POLICY IF EXISTS "achievements_read_allowed"            ON public.achievements;
DROP POLICY IF EXISTS "manage events"                        ON public.events;
DROP POLICY IF EXISTS "manage sets"                          ON public.exercise_sets;
DROP POLICY IF EXISTS "allowed read budgets"                 ON public.finance_budgets;
DROP POLICY IF EXISTS "allowed write budgets"                ON public.finance_budgets;
DROP POLICY IF EXISTS "allowed read cards"                   ON public.finance_cards;
DROP POLICY IF EXISTS "allowed write cards"                  ON public.finance_cards;
DROP POLICY IF EXISTS "allowed read categories"              ON public.finance_categories;
DROP POLICY IF EXISTS "allowed write categories"             ON public.finance_categories;
DROP POLICY IF EXISTS "allowed read debts"                   ON public.finance_debts;
DROP POLICY IF EXISTS "allowed write debts"                  ON public.finance_debts;
DROP POLICY IF EXISTS "allowed read summaries"               ON public.finance_monthly_summaries;
DROP POLICY IF EXISTS "allowed write summaries"              ON public.finance_monthly_summaries;
DROP POLICY IF EXISTS "allowed read recurring"               ON public.finance_recurring;
DROP POLICY IF EXISTS "allowed write recurring"              ON public.finance_recurring;
DROP POLICY IF EXISTS "allowed read savings goals"           ON public.finance_savings_goals;
DROP POLICY IF EXISTS "allowed write savings goals"          ON public.finance_savings_goals;
DROP POLICY IF EXISTS "allowed read tx"                      ON public.finance_transactions;
DROP POLICY IF EXISTS "allowed write tx"                     ON public.finance_transactions;
DROP POLICY IF EXISTS "goal_subtasks_all_allowed"            ON public.goal_subtasks;
DROP POLICY IF EXISTS "goals_all_allowed"                    ON public.goals;
DROP POLICY IF EXISTS "habit_logs_all_allowed"               ON public.habit_logs;
DROP POLICY IF EXISTS "habits_all_allowed"                   ON public.habits;
DROP POLICY IF EXISTS "manage ministry"                      ON public.ministry_items;
DROP POLICY IF EXISTS "allowed read profiles"                ON public.profiles;
DROP POLICY IF EXISTS "manage routine ex"                    ON public.routine_exercises;
DROP POLICY IF EXISTS "manage routines"                      ON public.routines;
DROP POLICY IF EXISTS "manage tasks"                         ON public.tasks;
DROP POLICY IF EXISTS "user_achievements_all_allowed"        ON public.user_achievements;
DROP POLICY IF EXISTS "user_stats_all_allowed"               ON public.user_stats;
DROP POLICY IF EXISTS "manage workouts"                      ON public.workout_logs;

-- ============================================================
-- 6) Políticas nuevas: scoped por usuario + share por ítem para pareja
-- ============================================================

-- profiles: cualquier autenticado puede leer perfiles básicos (necesario para mostrar nombre/avatar de la pareja)
CREATE POLICY profiles_read_all ON public.profiles
  FOR SELECT TO authenticated USING (true);

-- achievements (catálogo público para usuarios autenticados)
CREATE POLICY achievements_read ON public.achievements
  FOR SELECT TO authenticated USING (true);

-- user_stats / user_achievements (por usuario)
CREATE POLICY user_stats_own ON public.user_stats
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY user_achievements_own ON public.user_achievements
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- events (compartible)
CREATE POLICY events_select ON public.events FOR SELECT TO authenticated
  USING (
    created_by = auth.uid()
    OR (shared_with_partner = true AND created_by = public.get_partner_id(auth.uid()))
  );
CREATE POLICY events_insert ON public.events FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());
CREATE POLICY events_update ON public.events FOR UPDATE TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY events_delete ON public.events FOR DELETE TO authenticated
  USING (created_by = auth.uid());

-- tasks (privado por ahora)
CREATE POLICY tasks_own ON public.tasks FOR ALL TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());

-- ministry_items (privado)
CREATE POLICY ministry_items_own ON public.ministry_items FOR ALL TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());

-- goals (compartible)
CREATE POLICY goals_select ON public.goals FOR SELECT TO authenticated
  USING (
    created_by = auth.uid()
    OR (shared_with_partner = true AND created_by = public.get_partner_id(auth.uid()))
  );
CREATE POLICY goals_insert ON public.goals FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());
CREATE POLICY goals_update ON public.goals FOR UPDATE TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY goals_delete ON public.goals FOR DELETE TO authenticated
  USING (created_by = auth.uid());

-- goal_subtasks (heredan acceso del padre)
CREATE POLICY goal_subtasks_select ON public.goal_subtasks FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.goals g
    WHERE g.id = goal_subtasks.goal_id
      AND (g.created_by = auth.uid()
           OR (g.shared_with_partner = true AND g.created_by = public.get_partner_id(auth.uid())))
  ));
CREATE POLICY goal_subtasks_write ON public.goal_subtasks FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_subtasks.goal_id AND g.created_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_subtasks.goal_id AND g.created_by = auth.uid()));

-- habits / habit_logs (privado)
CREATE POLICY habits_own ON public.habits FOR ALL TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY habit_logs_own ON public.habit_logs FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.habits h WHERE h.id = habit_logs.habit_id AND h.created_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.habits h WHERE h.id = habit_logs.habit_id AND h.created_by = auth.uid()));

-- routines + routine_exercises + workout_logs + exercise_sets (privado)
CREATE POLICY routines_own ON public.routines FOR ALL TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY routine_exercises_own ON public.routine_exercises FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_exercises.routine_id AND r.created_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_exercises.routine_id AND r.created_by = auth.uid()));
CREATE POLICY workout_logs_own ON public.workout_logs FOR ALL TO authenticated
  USING (performed_by = auth.uid()) WITH CHECK (performed_by = auth.uid());
CREATE POLICY exercise_sets_own ON public.exercise_sets FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workout_logs w WHERE w.id = exercise_sets.workout_log_id AND w.performed_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.workout_logs w WHERE w.id = exercise_sets.workout_log_id AND w.performed_by = auth.uid()));

-- finance: helper para tablas con created_by + shared_with_partner
CREATE POLICY finance_tx_select ON public.finance_transactions FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR (shared_with_partner = true AND created_by = public.get_partner_id(auth.uid())));
CREATE POLICY finance_tx_write ON public.finance_transactions FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_tx_update ON public.finance_transactions FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_tx_delete ON public.finance_transactions FOR DELETE TO authenticated USING (created_by = auth.uid());

CREATE POLICY finance_rec_select ON public.finance_recurring FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR (shared_with_partner = true AND created_by = public.get_partner_id(auth.uid())));
CREATE POLICY finance_rec_write ON public.finance_recurring FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_rec_update ON public.finance_recurring FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_rec_delete ON public.finance_recurring FOR DELETE TO authenticated USING (created_by = auth.uid());

CREATE POLICY finance_cards_select ON public.finance_cards FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR (shared_with_partner = true AND created_by = public.get_partner_id(auth.uid())));
CREATE POLICY finance_cards_write ON public.finance_cards FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_cards_update ON public.finance_cards FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_cards_delete ON public.finance_cards FOR DELETE TO authenticated USING (created_by = auth.uid());

CREATE POLICY finance_debts_select ON public.finance_debts FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR (shared_with_partner = true AND created_by = public.get_partner_id(auth.uid())));
CREATE POLICY finance_debts_write ON public.finance_debts FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_debts_update ON public.finance_debts FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_debts_delete ON public.finance_debts FOR DELETE TO authenticated USING (created_by = auth.uid());

CREATE POLICY finance_sav_select ON public.finance_savings_goals FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR (shared_with_partner = true AND created_by = public.get_partner_id(auth.uid())));
CREATE POLICY finance_sav_write ON public.finance_savings_goals FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_sav_update ON public.finance_savings_goals FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_sav_delete ON public.finance_savings_goals FOR DELETE TO authenticated USING (created_by = auth.uid());

CREATE POLICY finance_budgets_select ON public.finance_budgets FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR (shared_with_partner = true AND created_by = public.get_partner_id(auth.uid())));
CREATE POLICY finance_budgets_write ON public.finance_budgets FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_budgets_update ON public.finance_budgets FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY finance_budgets_delete ON public.finance_budgets FOR DELETE TO authenticated USING (created_by = auth.uid());

-- finance_categories: por usuario (no compartido)
CREATE POLICY finance_cat_own ON public.finance_categories FOR ALL TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());

-- finance_monthly_summaries: por usuario
CREATE POLICY finance_sum_own ON public.finance_monthly_summaries FOR ALL TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());

-- ============================================================
-- 7) Función para aceptar invitación (SECURITY DEFINER, atómica)
-- ============================================================
CREATE OR REPLACE FUNCTION public.accept_couple_invitation(_token TEXT)
RETURNS public.couples LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  inv public.couple_invitations;
  uid UUID := auth.uid();
  new_row public.couples;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  SELECT * INTO inv FROM public.couple_invitations WHERE token = _token;
  IF inv IS NULL THEN RAISE EXCEPTION 'Invitación inválida'; END IF;
  IF inv.accepted_by IS NOT NULL THEN RAISE EXCEPTION 'Invitación ya usada'; END IF;
  IF inv.expires_at < now() THEN RAISE EXCEPTION 'Invitación expirada'; END IF;
  IF inv.inviter_id = uid THEN RAISE EXCEPTION 'No podés aceptar tu propia invitación'; END IF;
  IF EXISTS (SELECT 1 FROM public.couples WHERE user_a = uid OR user_b = uid) THEN
    RAISE EXCEPTION 'Ya estás vinculado a una pareja';
  END IF;
  IF EXISTS (SELECT 1 FROM public.couples WHERE user_a = inv.inviter_id OR user_b = inv.inviter_id) THEN
    RAISE EXCEPTION 'La persona que te invitó ya está vinculada';
  END IF;
  INSERT INTO public.couples (user_a, user_b) VALUES (inv.inviter_id, uid) RETURNING * INTO new_row;
  UPDATE public.couple_invitations SET accepted_by = uid, accepted_at = now() WHERE id = inv.id;
  RETURN new_row;
END $$;
GRANT EXECUTE ON FUNCTION public.accept_couple_invitation(TEXT) TO authenticated;

-- ============================================================
-- 8) Triggers de updated_at para nuevas tablas
-- ============================================================
CREATE TRIGGER couple_share_settings_updated_at
  BEFORE UPDATE ON public.couple_share_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
