
-- ============ HABITS ============
CREATE TABLE public.habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  emoji TEXT,
  color TEXT NOT NULL DEFAULT '#22c55e',
  frequency TEXT NOT NULL DEFAULT 'daily',
  target_per_week INT,
  order_index INT NOT NULL DEFAULT 0,
  archived BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habits TO authenticated;
GRANT ALL ON public.habits TO service_role;
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "habits_all_allowed" ON public.habits FOR ALL TO authenticated
  USING (public.is_allowed_user()) WITH CHECK (public.is_allowed_user() AND created_by = auth.uid());
CREATE TRIGGER habits_set_updated_at BEFORE UPDATE ON public.habits FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.habit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  habit_id UUID NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'done',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(habit_id, date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habit_logs TO authenticated;
GRANT ALL ON public.habit_logs TO service_role;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "habit_logs_all_allowed" ON public.habit_logs FOR ALL TO authenticated
  USING (public.is_allowed_user()) WITH CHECK (public.is_allowed_user());
CREATE INDEX habit_logs_habit_date_idx ON public.habit_logs(habit_id, date);

-- ============ GOALS ============
CREATE TABLE public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'personal',
  image_url TEXT,
  target_date DATE,
  status TEXT NOT NULL DEFAULT 'active',
  progress_override INT,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goals TO authenticated;
GRANT ALL ON public.goals TO service_role;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "goals_all_allowed" ON public.goals FOR ALL TO authenticated
  USING (public.is_allowed_user()) WITH CHECK (public.is_allowed_user() AND created_by = auth.uid());
CREATE TRIGGER goals_set_updated_at BEFORE UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.goal_subtasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goal_subtasks TO authenticated;
GRANT ALL ON public.goal_subtasks TO service_role;
ALTER TABLE public.goal_subtasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "goal_subtasks_all_allowed" ON public.goal_subtasks FOR ALL TO authenticated
  USING (public.is_allowed_user()) WITH CHECK (public.is_allowed_user());

-- ============ ACHIEVEMENTS ============
CREATE TABLE public.achievements (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'trophy',
  max_level INT NOT NULL DEFAULT 1,
  targets INT[] NOT NULL,
  xp_rewards INT[] NOT NULL,
  source TEXT NOT NULL
);
GRANT SELECT ON public.achievements TO authenticated;
GRANT ALL ON public.achievements TO service_role;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "achievements_read_allowed" ON public.achievements FOR SELECT TO authenticated
  USING (public.is_allowed_user());

CREATE TABLE public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  achievement_key TEXT NOT NULL REFERENCES public.achievements(key) ON DELETE CASCADE,
  level INT NOT NULL DEFAULT 0,
  progress INT NOT NULL DEFAULT 0,
  unlocked_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, achievement_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_achievements TO authenticated;
GRANT ALL ON public.user_achievements TO service_role;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_achievements_all_allowed" ON public.user_achievements FOR ALL TO authenticated
  USING (public.is_allowed_user()) WITH CHECK (public.is_allowed_user());

CREATE TABLE public.user_stats (
  user_id UUID PRIMARY KEY,
  total_xp INT NOT NULL DEFAULT 0,
  level INT NOT NULL DEFAULT 1,
  current_streak INT NOT NULL DEFAULT 0,
  longest_streak INT NOT NULL DEFAULT 0,
  last_active_date DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_stats TO authenticated;
GRANT ALL ON public.user_stats TO service_role;
ALTER TABLE public.user_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_stats_all_allowed" ON public.user_stats FOR ALL TO authenticated
  USING (public.is_allowed_user()) WITH CHECK (public.is_allowed_user());

-- ============ EXTEND routine_exercises ============
ALTER TABLE public.routine_exercises
  ADD COLUMN IF NOT EXISTS muscle_group TEXT,
  ADD COLUMN IF NOT EXISTS equipment TEXT,
  ADD COLUMN IF NOT EXISTS rest_seconds INT DEFAULT 90;

ALTER TABLE public.routines
  ADD COLUMN IF NOT EXISTS day_of_week INT,
  ADD COLUMN IF NOT EXISTS color TEXT DEFAULT '#ef4444';

-- ============ SEED achievements ============
INSERT INTO public.achievements (key, name, description, category, icon, max_level, targets, xp_rewards, source) VALUES
  ('incendiario', 'Incendiario', 'Mantén una racha de días activos', 'habitos', 'flame', 5, ARRAY[3,7,14,30,60], ARRAY[50,150,300,600,1200], 'streak'),
  ('habituado', 'Habituado', 'Completa hábitos en total', 'habitos', 'check', 5, ARRAY[10,50,150,500,1500], ARRAY[50,150,300,600,1200], 'habit_done'),
  ('tarea_terminada', 'Cazatareas', 'Completa tareas', 'tareas', 'list-checks', 5, ARRAY[5,25,100,300,1000], ARRAY[30,100,250,500,1000], 'task_done'),
  ('concentrado', 'Concentrado', 'Sesiones de entrenamiento registradas', 'enfocar', 'dumbbell', 5, ARRAY[1,10,50,100,200], ARRAY[100,200,400,800,1500], 'workout_done'),
  ('musculo', 'Levantador', 'Sets de ejercicio registrados', 'enfocar', 'biceps', 5, ARRAY[10,100,500,2000,5000], ARRAY[50,150,400,800,1500], 'set_done'),
  ('mes_perfecto', 'Mes perfecto', 'Días con TODOS los hábitos completos', 'habitos', 'medal', 4, ARRAY[7,15,30,60], ARRAY[200,500,1200,2500], 'perfect_day'),
  ('meta_cumplida', 'Cumplidor', 'Metas completadas', 'metas', 'target', 5, ARRAY[1,3,10,25,50], ARRAY[100,300,800,2000,5000], 'goal_done'),
  ('madrugador', 'Madrugador', 'Marca un hábito antes de las 8am', 'enfocar', 'sunrise', 3, ARRAY[5,20,60], ARRAY[50,150,400], 'early_log'),
  ('veterano', 'Veterano', 'Días desde tu registro', 'especial', 'shield', 5, ARRAY[7,30,90,180,365], ARRAY[100,300,700,1500,3000], 'tenure'),
  ('ministerio_fiel', 'Ministerio Fiel', 'Actividades del ministerio completadas', 'especial', 'heart', 5, ARRAY[3,10,25,75,200], ARRAY[100,250,500,1200,2500], 'ministry_done'),
  ('planificador', 'Planificador', 'Eventos creados en el calendario', 'tareas', 'calendar', 4, ARRAY[5,20,60,200], ARRAY[40,120,300,800], 'event_created'),
  ('xp_collector', 'Coleccionista XP', 'XP total acumulada', 'especial', 'sparkles', 5, ARRAY[500,2500,10000,30000,100000], ARRAY[0,0,0,0,0], 'xp')
ON CONFLICT (key) DO NOTHING;
