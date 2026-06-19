-- Ejecutá este script en Supabase → SQL Editor → New query → Run
-- Catálogo único: todos los juegos en `deals`, los filtros se aplican al consultar.

create table if not exists public.deals (
  id text primary key,
  game_id text not null,
  title text not null,
  image_url text,
  platform text not null default 'steam',
  original_price numeric not null,
  sale_price numeric not null,
  discount_percent integer not null,
  currency text not null,
  store_url text not null,
  review_count integer,
  rating_percent integer,
  review_label text,
  game_modes text,
  genres text[] default '{}',
  categories text[] default '{}',
  promotion_label text,
  promotion_type text check (
    promotion_type is null
    or promotion_type in ('giveaway', 'free_weekend', 'limited_trial')
  ),
  ends_at timestamptz,
  catalog_discount_percent integer,
  sort_order integer not null default 0,
  synced_at timestamptz not null default now()
);

create table if not exists public.deal_sync_metadata (
  id text primary key default 'catalog',
  last_synced_at timestamptz not null default now(),
  deal_count integer not null default 0
);

create index if not exists deals_sort_order_idx on public.deals (sort_order);
create index if not exists deals_discount_percent_idx on public.deals (discount_percent);
create index if not exists deals_genres_idx on public.deals using gin (genres);
create index if not exists deals_categories_idx on public.deals using gin (categories);

alter table public.deals enable row level security;
alter table public.deal_sync_metadata enable row level security;

create policy "deals_select_public"
  on public.deals for select using (true);

create policy "deals_insert_public"
  on public.deals for insert with check (true);

create policy "deals_update_public"
  on public.deals for update using (true);

create policy "deals_delete_public"
  on public.deals for delete using (true);

create policy "sync_metadata_select_public"
  on public.deal_sync_metadata for select using (true);

create policy "sync_metadata_insert_public"
  on public.deal_sync_metadata for insert with check (true);

create policy "sync_metadata_update_public"
  on public.deal_sync_metadata for update using (true);
