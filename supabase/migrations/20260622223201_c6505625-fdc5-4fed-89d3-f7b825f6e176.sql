CREATE TABLE public.push_delivery_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  endpoint TEXT,
  direction TEXT NOT NULL CHECK (direction IN ('send', 'received', 'click')),
  source TEXT NOT NULL DEFAULT 'test' CHECK (source IN ('test', 'event', 'habit', 'unknown')),
  status INTEGER,
  status_text TEXT,
  provider_body TEXT,
  error TEXT,
  payload JSONB,
  payload_title TEXT,
  tag TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT ON public.push_delivery_log TO authenticated;
GRANT INSERT, SELECT, UPDATE, DELETE ON public.push_delivery_log TO service_role;

ALTER TABLE public.push_delivery_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own push delivery log"
ON public.push_delivery_log
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE INDEX push_delivery_log_user_created_idx
ON public.push_delivery_log (user_id, created_at DESC);

CREATE INDEX push_delivery_log_endpoint_created_idx
ON public.push_delivery_log (endpoint, created_at DESC);

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS time_zone TEXT NOT NULL DEFAULT 'America/Argentina/Buenos_Aires';

ALTER TABLE public.push_subscriptions
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now();

CREATE TRIGGER set_push_subscriptions_updated_at
BEFORE UPDATE ON public.push_subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();