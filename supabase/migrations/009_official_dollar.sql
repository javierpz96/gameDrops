create table if not exists public.official_dollar_rates (
  id text primary key default 'oficial',
  compra numeric not null,
  venta numeric not null,
  fecha_actualizacion timestamptz not null,
  synced_at timestamptz not null default now()
);

alter table public.official_dollar_rates enable row level security;

create policy "official_dollar_select_public"
  on public.official_dollar_rates for select using (true);
