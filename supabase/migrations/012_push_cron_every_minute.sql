-- ============================================================
-- 012 – Ciclo notifiche ogni minuto (pg_cron + pg_net)
--
-- Il cron di Vercel sul piano Hobby può girare solo una volta al giorno e
-- quello di GitHub non è affidabile. Qui lo scheduler gira dentro Supabase e
-- chiama POST /api/push/cron ogni minuto.
--
-- Il ciclo è sicuro ad alta frequenza: daily/reminder usano una dedupe_key
-- per giorno e dispositivo, i retry hanno un ritardo minimo di 10 minuti e
-- le notifiche programmate non superano 3 tentativi.
--
-- PROCEDURA (SQL Editor di Supabase):
--   1. Abilita le estensioni "pg_cron", "pg_net" e "vault" in
--      Dashboard > Database > Extensions (le create qui sotto se il ruolo
--      ha i permessi).
--   2. Crea i due segreti (sostituisci i valori):
--        select vault.create_secret('https://christmas-wonderland-2u1o.vercel.app', 'wonderland_push_url');
--        select vault.create_secret('IL_TUO_PUSH_SCHEDULER_SECRET', 'wonderland_push_cron');
--      Usa lo stesso segreto configurato su Vercel come PUSH_SCHEDULER_SECRET
--      (o CRON_SECRET).
--   3. Esegui questo file.
--
-- I segreti restano in Vault: la query schedulata li legge a ogni esecuzione,
-- quindi non finiscono mai in chiaro nel testo del job.
-- ============================================================

create schema if not exists extensions;
create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

do $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url
  from vault.decrypted_secrets
  where name = 'wonderland_push_url';

  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'wonderland_push_cron';

  if v_url is null or v_secret is null then
    raise exception 'Crea prima i segreti Vault wonderland_push_url e wonderland_push_cron (vedi intestazione del file).';
  end if;

  begin
    perform extensions.cron.unschedule('wonderland-push-cycle');
  exception when others then null;
  end;

  perform extensions.cron.schedule(
    'wonderland-push-cycle',
    '* * * * *',
    $cron$
      select extensions.net.http_post(
        url := (
          select decrypted_secret from vault.decrypted_secrets
          where name = 'wonderland_push_url'
        ) || '/api/push/cron',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            select decrypted_secret from vault.decrypted_secrets
            where name = 'wonderland_push_cron'
          )
        ),
        body := '{}'::jsonb
      );
    $cron$
  );
end $$;

-- Verifica: select jobid, schedule, active from extensions.cron.job;
-- Rimozione: select extensions.cron.unschedule('wonderland-push-cycle');
