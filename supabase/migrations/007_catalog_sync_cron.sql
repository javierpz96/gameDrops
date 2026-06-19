-- Cron del catálogo: cada 5 horas invoca la Edge Function sync-deal-catalog.
-- Requiere pg_cron y pg_net (habilitados en Supabase hosted).

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Idempotente: quita el job si ya existía.
do $$
begin
  perform cron.unschedule('sync-deal-catalog-every-5h');
  perform cron.unschedule('sync-deal-catalog-hourly');
exception
  when others then null;
end $$;

select cron.schedule(
  'sync-deal-catalog-hourly',
  '0 * * * *',
  $$
  select net.http_post(
    url := 'https://fsmjqayjhghwbfgsfmck.supabase.co/functions/v1/sync-deal-catalog',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'service_role_key'
        limit 1
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 600000
  ) as request_id;
  $$
);
