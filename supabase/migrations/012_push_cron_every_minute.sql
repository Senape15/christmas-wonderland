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
-- PROCEDURA:
--   1. Abilita le estensioni "pg_cron" e "pg_net" in
--      Dashboard > Database > Extensions (le crea anche questo file).
--   2. SOSTITUISCI i due placeholder qui sotto con:
--        - l'URL pubblico dell'app (senza slash finale)
--        - lo stesso segreto di PUSH_SCHEDULER_SECRET / CRON_SECRET su Vercel
--   3. Esegui tutto il file.
--
-- La tabella di configurazione ha RLS attivo e nessuna policy: è leggibile
-- solo da postgres/service_role, mai da un client autenticato.
-- ============================================================

-- Supabase crea gli schemi `cron` e `net`: usare quei nomi, non qualificare
-- con `extensions.` (verrebbe letto come riferimento cross-database).
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.push_cron_config (
  id boolean primary key default true check (id),
  app_url text not null,
  cron_secret text not null
);

alter table public.push_cron_config enable row level security;

-- SOSTITUISCI QUI -----------------------------------------------------------
insert into public.push_cron_config (id, app_url, cron_secret)
values (
  true,
 'https://christmas-wonderland-2u1o.vercel.app',
 'b835fea4de8945d348846e6b5338279d91e49ba123fb3af5be0817a238c510e7'
)
on conflict (id) do update set
  app_url = excluded.app_url,
  cron_secret = excluded.cron_secret;
-- --------------------------------------------------------------------------

do $$
declare
  v_url text;
  v_secret text;
begin
  select app_url, cron_secret into v_url, v_secret
  from public.push_cron_config
  where id;

  if v_url is null or v_secret is null
     or v_url like 'INSERISCI%' or v_secret like 'INSERISCI%' then
    raise exception 'Sostituisci i due placeholder in questo file con URL e segreto reali.';
  end if;

  begin
    perform cron.unschedule('wonderland-push-cycle');
  exception when others then null;
  end;

  perform cron.schedule(
    'wonderland-push-cycle',
    '* * * * *',
    $cron$
      select net.http_post(
        url := (select app_url from public.push_cron_config where id) || '/api/push/cron',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (select cron_secret from public.push_cron_config where id)
        ),
        body := '{}'::jsonb
      );
    $cron$
  );
end $$;

-- Verifica: select jobid, schedule, active from cron.job;
-- Rimozione: select cron.unschedule('wonderland-push-cycle');
