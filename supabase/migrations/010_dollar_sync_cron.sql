-- Cron del dólar oficial: cada hora invoca sync-official-dollar.
-- Requiere pg_cron, pg_net y el secret service_role_key en Vault.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
begin
  perform cron.unschedule('sync-official-dollar-hourly');
exception
  when others then null;
end $$;

select cron.schedule(
  'sync-official-dollar-hourly',
  '0 * * * *',
  $$
  select net.http_post(
    url := 'https://fsmjqayjhghwbfgsfmck.supabase.co/functions/v1/sync-official-dollar',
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
    timeout_milliseconds := 30000
  ) as request_id;
  $$
);
