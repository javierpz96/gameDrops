-- Ejecutá si ya tenés la tabla deals creada sin columnas de promoción gratis.

alter table public.deals
  add column if not exists promotion_type text check (
    promotion_type is null
    or promotion_type in ('giveaway', 'free_weekend', 'limited_trial')
  ),
  add column if not exists ends_at timestamptz;

create index if not exists deals_promotion_type_idx on public.deals (promotion_type);
