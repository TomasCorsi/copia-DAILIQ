CREATE TABLE public.daily_devotionals (
  date DATE PRIMARY KEY,
  verse_reference TEXT NOT NULL,
  verse_text TEXT NOT NULL,
  reflection TEXT NOT NULL,
  application TEXT NOT NULL,
  question TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.daily_devotionals TO anon, authenticated;
GRANT ALL ON public.daily_devotionals TO service_role;

ALTER TABLE public.daily_devotionals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read daily devotional"
  ON public.daily_devotionals
  FOR SELECT
  TO anon, authenticated
  USING (true);
