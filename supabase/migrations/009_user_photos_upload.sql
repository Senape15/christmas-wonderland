-- ============================================================
-- Christmas Wonderland – FASE 9 (additiva): upload foto utente
-- Migration: 009_user_photos_upload.sql
--
-- Aggiunge un bucket PRIVATO per le foto caricate dagli utenti.
-- Le foto restano di proprietà dell'utente: nessun URL pubblico
-- permanente, solo URL firmati di breve durata generati sul server.
-- Eseguire nel SQL Editor di Supabase (non `supabase db push`).
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'user-photos', 'user-photos', false, 5242880,
  array['image/jpeg','image/png','image/webp','image/gif']
)
on conflict (id) do nothing;

-- Il percorso è `<user_id>/<giorno>/<uuid>.<ext>`: il primo segmento
-- identifica il proprietario.
drop policy if exists "Users read own photos" on storage.objects;
create policy "Users read own photos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'user-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users upload own photos" on storage.objects;
create policy "Users upload own photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'user-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own photos" on storage.objects;
create policy "Users delete own photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'user-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- L'utente può rimuovere una propria foto dal diario, oltre a caricarla.
drop policy if exists "Users delete their own photo rows" on public.user_photos;
create policy "Users delete their own photo rows"
  on public.user_photos for delete
  to authenticated
  using (auth.uid() = user_id);
