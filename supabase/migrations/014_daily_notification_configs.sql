-- ============================================================
-- 014 – Testi modificabili delle notifiche giornaliere
--
-- Le notifiche automatiche (daily + reminder) sono generate a ogni ciclo da
-- src/lib/push/generate.ts. Questa tabella ne permette la personalizzazione
-- prima dell'invio: una riga per giorno con titolo, testo e testo del
-- promemoria. Se un giorno non ha una riga, valgono i testi predefiniti.
-- `is_active = false` disattiva entrambe le notifiche per quel giorno.
--
-- RLS attivo senza policy: solo il service role (azioni admin) può leggere
-- e scrivere. Nessun utente normale può modificare i testi altrui.
-- ============================================================

create table if not exists public.daily_notification_configs (
  day_number     integer primary key check (day_number between 1 and 24),
  title          text not null default '',
  body           text not null default '',
  reminder_body  text not null default '',
  is_active      boolean not null default true,
  updated_at     timestamptz not null default now()
);

alter table public.daily_notification_configs enable row level security;

create index if not exists idx_daily_notification_configs_active
  on public.daily_notification_configs (day_number) where is_active;
