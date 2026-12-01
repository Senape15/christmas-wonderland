-- ============================================================
-- 010 – Seed: pacchi (regali fisici) dei 24 giorni
--
-- Ogni giorno apre un pacco numerato diverso:
--   giorno → pacco
--    1→17   2→4    3→21   4→9    5→13   6→2
--    7→24   8→6    9→19  10→11  11→1   12→15
--   13→8   14→23  15→22  16→5   17→14  18→3
--   19→20  20→12  21→7   22→18  23→10  24→16
-- Per ogni giorno si crea (o si aggiorna) un regalo "Pacco N" in
-- public.physical_gifts. Il luogo del regalo è quello del punto interattivo
-- associato a quel giorno (village_hotspots.day_number); se il giorno non ha
-- un punto, ricade su "Piazza Centrale".
--
-- Idempotente: se esiste già un regalo per lo stesso (luogo, giorno) ne
-- aggiorna nome e note, senza toccare stato di preparazione, immagine e una
-- descrizione già scritta. I quiz e la storia sono nella 011.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Pacchi
-- ------------------------------------------------------------
with plan(day_number, pacco) as (
  values
    (1, 17), (2, 4),  (3, 21), (4, 9),  (5, 13), (6, 2),
    (7, 24), (8, 6),  (9, 19), (10, 11), (11, 1), (12, 15),
    (13, 8), (14, 23), (15, 22), (16, 5), (17, 14), (18, 3),
    (19, 20), (20, 12), (21, 7), (22, 18), (23, 10), (24, 16)
),
fallback as (
  select id from public.village_locations where slug = 'piazza-centrale' limit 1
)
insert into public.physical_gifts
  (location_id, day_number, name, description, preparation_status,
   admin_notes, delivery_instructions, is_active, sort_order, category)
select
  coalesce(h.location_id, f.id),
  p.day_number,
  format('Pacco %s', p.pacco),
  format('Oggi tocca al pacco numero %s.', p.pacco),
  'da_preparare',
  format('%s dicembre → Pacco %s', p.day_number, p.pacco),
  format('Consegnare il pacco numero %s per il %s dicembre.', p.pacco, p.day_number),
  true,
  p.day_number,
  'regalo'
from plan p
cross join fallback f
left join lateral (
  select hs.location_id
  from public.village_hotspots hs
  where hs.day_number = p.day_number
    and hs.is_active
  order by hs.sort_order
  limit 1
) h on true
where coalesce(h.location_id, f.id) is not null
on conflict (location_id, day_number) do update set
  name = excluded.name,
  admin_notes = excluded.admin_notes,
  delivery_instructions = excluded.delivery_instructions,
  sort_order = excluded.sort_order,
  description = case
    when public.physical_gifts.description = '' then excluded.description
    else public.physical_gifts.description
  end;
