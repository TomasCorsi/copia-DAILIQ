alter table public.events
  add column if not exists reminder_minutes integer default 30,
  add column if not exists notified_at timestamptz;

create index if not exists events_reminder_pending_idx
  on public.events (start_at)
  where notified_at is null and reminder_minutes is not null;