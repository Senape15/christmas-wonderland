-- ============================================================
-- 013 – Sblocco giorni alle 08:00, notifiche giornaliere alle 12:00
--
-- Sostituisce la normalizzazione a mezzanotte della migrazione 005:
--   - advent_days.unlock_date → ore 08:00 del giorno civile Europe/Rome
--     (prima risultava alle 23:00 UTC del giorno precedente);
--   - notification_preferences.preferred_time → 12:00 per tutti gli utenti.
--
-- Con preferred_time = 12:00 la notifica giornaliera parte a mezzogiorno e
-- il promemoria (4 ore dopo, solo se la casella non è stata aperta) alle
-- 16:00. Le ore di silenzio 22:00-07:00 restano invariate.
--
-- Idempotente: ricalcola sempre lo stesso istante a partire dal giorno civile
-- già presente in unlock_date.
-- ============================================================

-- 1. Sblocco dei giorni alle 08:00 di Roma.
update public.advent_days
set unlock_date =
  ((date_trunc('day', unlock_date at time zone 'Europe/Rome') + interval '8 hours')
   at time zone 'Europe/Rome')
where unlock_date is distinct from
  ((date_trunc('day', unlock_date at time zone 'Europe/Rome') + interval '8 hours')
   at time zone 'Europe/Rome');

-- 2. Orario preferito delle notifiche: mezzogiorno per tutti.
update public.notification_preferences
set preferred_time = time '12:00',
    updated_at = now()
where preferred_time is distinct from time '12:00';

-- Verifica:
-- select day_number, unlock_date, unlock_date at time zone 'Europe/Rome' as rome
-- from public.advent_days order by day_number;
-- select preferred_time, count(*) from public.notification_preferences group by 1;
