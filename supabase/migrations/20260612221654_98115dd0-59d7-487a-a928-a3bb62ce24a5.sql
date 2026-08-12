
-- Habits: reminder + shared flag
ALTER TABLE public.habits
  ADD COLUMN IF NOT EXISTS reminder_time time,
  ADD COLUMN IF NOT EXISTS is_shared boolean NOT NULL DEFAULT false;

-- Ministry: minutes for time tracking
ALTER TABLE public.ministry_items
  ADD COLUMN IF NOT EXISTS minutes integer;

-- Profiles: monthly ministry goal (minutes)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS monthly_ministry_goal integer NOT NULL DEFAULT 0;

-- Enable realtime on shared tables so both users see updates instantly
DO $$
BEGIN
  PERFORM 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='habit_logs';
  IF NOT FOUND THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.habit_logs; END IF;
  PERFORM 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='habits';
  IF NOT FOUND THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.habits; END IF;
  PERFORM 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='goals';
  IF NOT FOUND THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.goals; END IF;
  PERFORM 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='goal_subtasks';
  IF NOT FOUND THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.goal_subtasks; END IF;
  PERFORM 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='events';
  IF NOT FOUND THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.events; END IF;
  PERFORM 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='ministry_items';
  IF NOT FOUND THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.ministry_items; END IF;
  PERFORM 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='routines';
  IF NOT FOUND THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.routines; END IF;
  PERFORM 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='workout_logs';
  IF NOT FOUND THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.workout_logs; END IF;
  PERFORM 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='user_stats';
  IF NOT FOUND THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.user_stats; END IF;
END $$;
