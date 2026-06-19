-- Si ya creaste las tablas antes, ejecutá esto en Supabase SQL Editor.

alter table public.deals drop constraint if exists deals_filter_category_check;
alter table public.deals
  add constraint deals_filter_category_check
  check (filter_category in ('80plus', 'under5000', 'under2000'));

alter table public.deal_sync_metadata drop constraint if exists deal_sync_metadata_filter_category_check;
alter table public.deal_sync_metadata
  add constraint deal_sync_metadata_filter_category_check
  check (filter_category in ('80plus', 'under5000', 'under2000'));
