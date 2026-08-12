CREATE TABLE public.daily_devotionals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL UNIQUE,
  verse_text TEXT NOT NULL,
  verse_reference TEXT NOT NULL,
  reflection TEXT NOT NULL,
  application TEXT NOT NULL,
  question TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT ON public.daily_devotionals TO authenticated;
GRANT ALL ON public.daily_devotionals TO service_role;

ALTER TABLE public.daily_devotionals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read devotionals"
  ON public.daily_devotionals
  FOR SELECT
  TO authenticated
  USING (true);

CREATE TRIGGER set_daily_devotionals_updated_at
  BEFORE UPDATE ON public.daily_devotionals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_daily_devotionals_date ON public.daily_devotionals(date DESC);