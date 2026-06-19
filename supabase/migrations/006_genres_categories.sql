-- Solo agrega géneros y categorías. No usa is_coop.
-- En Steam, co-op es una CATEGORÍA ("Co-op", "Cooperativo"), no un género.

alter table public.deals
  add column if not exists genres text[] default '{}',
  add column if not exists categories text[] default '{}';

create index if not exists deals_genres_idx on public.deals using gin (genres);
create index if not exists deals_categories_idx on public.deals using gin (categories);
