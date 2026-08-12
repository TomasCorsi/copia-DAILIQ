
SELECT cron.unschedule('generate-daily-devotional');
DROP TABLE IF EXISTS public.daily_devotionals CASCADE;
