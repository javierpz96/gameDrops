alter table public.deal_sync_metadata
  add column if not exists sync_phase text not null default 'paid',
  add column if not exists search_cursor integer not null default 0,
  add column if not exists paid_min_discount integer not null default 80,
  add column if not exists paid_collected integer not null default 0,
  add column if not exists free_collected integer not null default 0,
  add column if not exists cycle_started_at timestamptz,
  add column if not exists last_batch_at timestamptz;
