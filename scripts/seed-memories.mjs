/**
 * Seed idempotente dei contenuti dei Ricordi (Fase 6).
 *
 * Eseguire con:
 *   node --env-file=.env.local scripts/seed-memories.mjs
 *
 * Usa solo la service role, mai nel browser. Gli id sono derivati da chiavi
 * stabili, quindi rieseguire lo script aggiorna le righe invece di duplicarle.
 * Il collegamento luogo → giorno viene letto da village_hotspots: nessuna
 * mappa codificata nel sorgente.
 */
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Servono NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY");

const supabase = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function stableId(label) {
  const bytes = createHash("sha256").update(label).digest();
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const contents = [
  [1, "letter", "La prima lettera", "Ciao! Sono Nico. Ho cominciato a nascondere piccoli segni in tutto il villaggio: se li trovi, il libro dei ricordi si riempie da sé. Oggi cerca la cassetta delle lettere."],
  [2, "note", "Un'impronta nella neve", "Le impronte davanti alla porta sono nuove. Qualcuno è passato prima dell'alba e ha lasciato un messaggio: «Ogni giorno nasconde qualcosa, basta guardare bene»."],
  [3, "clue", "Un indizio tra i rami", "Tra i rami dello scaffale c'è un biglietto piegato: «Il primo simbolo è come la neve: piccolo, ma cambia tutto». Tienilo a mente per la collezione."],
  [4, "letter", "Sotto il grande albero", "L'albero sembra più luminoso di ieri. Nico ha scritto: «Qui comincia la parte più bella del viaggio. Torna quando il villaggio è silenzioso»."],
  [5, "object", "La pallina di vetro", "Una pallina di vetro riflette il villaggio al contrario. Dentro sembra di vedere una finestra illuminata che non hai ancora notato."],
  [6, "note", "Profumo di cannella", "Dalla cucina arriva un profumo dolce. Sul biglietto accanto al forno c'è scritto: «Le cose migliori si riconoscono dall'odio prima ancora che dal sapore». "],
  [7, "clue", "Il timbro postale", "Lo sportello postale ha un timbro diverso ogni mattina. Oggi raffigura una stella: «La troverai di nuovo quando il conto alla rovescia si accorcia»."],
  [8, "letter", "La pagina del diario", "Hai trovato una pagina strappata da un vecchio diario: «Scrivo ciò che vedo, così nessun momento si perde». Da oggi anche il tuo libro cresce."],
  [9, "object", "La campanella", "Una piccola campanella penzola dalla vetrina. Se la sfiori, senti un suono sottile: «Serve a ricordarti che sei sulla strada giusta»."],
  [10, "note", "La panchina innevata", "La neve sulla panchina è stata spazzata via da poco. Qualcuno si è seduto a guardare il bosco e ha lasciato un biglietto: «Rallenta, qui il tempo è diverso»."],
  [11, "clue", "Le rotaie del trenino", "Il trenino fermo ha una rotaia coperta di ghiaccio. «Segui la direzione delle rotaie», dice il messaggio, «e troverai il punto da cui è partito tutto»."],
  [12, "letter", "La corona dell'Avvento", "Quattro candele, una in più ogni domenica. Nico scrive: «Anche le cose piccole, sommate, diventano luce»."],
  [13, "object", "La chiave piccola", "Una chiave minuscola, senza serratura a cui adattarsi. «Non apre una porta», spiega il biglietto, «apre un ricordo»."],
  [14, "note", "La dispensa segreta", "Nella dispensa manca solo un barattolo: quello delle spezie. Sopra lo scaffale c'è scritto: «Quello che serve è già nel tuo zaino»."],
  [15, "clue", "La luce del lampione", "Il lampione è acceso anche di giorno. «La luce non serve a vedere», dice il messaggio, «serve a essere visti»."],
  [16, "letter", "Una slitta sulla neve", "La slitta è carica di pacchi ma nessuno la sta trainando. «Forse qualcuno ha già fatto il tuo lavoro», scherza Nico, «oppure ti sta aspettando»."],
  [17, "object", "Il nastro rosso", "Un nastro rosso legato a un ramo. «I doni non si contano», dice il biglietto, «si riconoscono da chi li ha preparati»."],
  [18, "clue", "L'archivio delle lettere", "Nell'archivio c'è una lettera senza indirizzo: «Quando avrai raccolto abbastanza indizi, saprai dove mandarla». Il nome del destinatario è ancora coperto."],
  [19, "note", "Il magazzino silenzioso", "Il magazzino è in ordine perfetto, tranne una scatola fuori posto. «Il disordine è un indizio», annota Nico, «quando tutti gli altri sono troppo ordinati»."],
  [20, "object", "Il fiocco di neve", "Un fiocco di neve perfetto resta sospeso nella vetrina. «Nessuno è uguale a un altro», dice il cartellino, «e questo è l'unico errore che non si corregge»."],
  [21, "letter", "Il tavolino sul balcone", "Sul tavolino c'è una tazza ancora calda. «Sediti», scrive Nico. «Sei arrivato fin qui, puoi permetterti una pausa»."],
  [22, "clue", "La casa sul lago", "Dalla riva si vede una finestra accesa. «Il riflesso sull'acqua è il doppio della verità», avverte il biglietto: «guarda entrambe»."],
  [23, "note", "La vetrina illuminata", "La vetrina principale è l'ultima a spegnersi. «Domani non ci saranno più messaggi», leggevi. «Solo quello che hai raccolto»."],
  [24, "letter", "L'ultimo messaggio", "Nico ha lasciato solo una riga: «Hai aperto ogni giorno. Ora il libro è tuo: sfoglialo e ritrova il villaggio da dove è cominciato». Buon Natale."],
];

const elfMessages = [
  [1, "Il primo segno è nella cassetta delle lettere. Buon Avvento!"],
  [2, "Hai visto le impronte? Io no. Certo che no."],
  [3, "Lo scaffale dei giocattoli nasconde sempre qualcosa."],
  [4, "Sotto l'albero le cose si vedono meglio."],
  [5, "Guarda la pallina di vetro: il villaggio è al contrario."],
  [6, "Il profumo di cannella arriva prima del dolce."],
  [7, "Oggi il timbro è una stella. Tienilo a mente."],
  [8, "Una pagina di diario è un ricordo che non si perde."],
  [9, "La campanella suona piano per chi sa ascoltare."],
  [10, "La panchina è il posto migliore per rallentare."],
  [11, "Le rotaie sanno sempre dove portare."],
  [12, "Una candela in più, un ricordo in più."],
  [13, "La chiave piccola apre i ricordi, non le porte."],
  [14, "Nella dispensa manca solo quel barattolo misterioso."],
  [15, "Anche di giorno, un lampione può essere utile."],
  [16, "La slitta è carica: qualcuno ha già lavorato."],
  [17, "Il nastro rosso è il segno che qualcuno ci tiene."],
  [18, "Nell'archivio c'è una lettera senza indirizzo."],
  [19, "Una scatola fuori posto può dire più di dieci ordinate."],
  [20, "Ogni fiocco di neve è un piccolo errore perfetto."],
  [21, "La tazza è ancora calda: fermati un momento."],
  [22, "Sul lago i riflessi raccontano due storie."],
  [23, "La vetrina si spegne per ultima, come i ricordi."],
  [24, "Il libro è tuo. Sfoglialo con calma. — Nico"],
];

const memoryEntries = [
  [1, "album", "L'inizio del viaggio", "Il primo giorno dell'Avvento: una lettera, una cassetta e la sensazione che qualcosa sia già cominciato."],
  [4, "album", "Il grande albero", "Sotto l'albero il villaggio sembra più luminoso. È qui che i ricordi hanno cominciato ad accumularsi."],
  [8, "album", "Il profumo del pane", "La cucina ha riscaldato la giornata: cannella, pane e una pagina di diario ritrovata."],
  [12, "album", "La luce della corona", "Quattro candele, una in più ogni domenica. Anche le cose piccole, sommate, diventano luce."],
  [16, "album", "La slitta nel bosco", "Una slitta carica e nessuno che la traina: il villaggio ha i suoi modi per aiutare."],
  [20, "album", "Il fiocco di neve", "Nessun fiocco è uguale a un altro. È l'unico errore che non si corregge."],
  [24, "album", "L'ultimo giorno", "L'Avvento finisce, ma il libro resta aperto: ogni pagina è un giorno che hai vissuto."],
  [24, "finale", "Il libro dei ricordi", "Hai raccolto lettere, oggetti, simboli e piccoli indizi. Il villaggio li ha custoditi per te, un giorno alla volta."],
];

const symbols = [
  [3, "❄️", "Fiocco di neve", "comune", "Il primo simbolo: piccolo, diverso ogni volta."],
  [6, "🕯️", "Candela", "comune", "La luce che cresce una candela alla volta."],
  [9, "🔔", "Campanella", "raro", "Suona piano per chi sa ascoltare."],
  [12, "🎄", "Albero", "raro", "Il punto da cui il viaggio è cominciato."],
  [18, "✉️", "Lettera", "speciale", "Un messaggio senza indirizzo, custodito nell'archivio."],
  [24, "⭐", "Stella", "speciale", "L'ultimo segno: il libro è nelle tue mani."],
];

async function upsert(table, rows, idPrefix) {
  if (!rows.length) return 0;
  const payload = rows.map((row, index) => ({ id: stableId(`${idPrefix}:${index}:${JSON.stringify(row).slice(0, 80)}`), ...row }));
  const { error } = await supabase.from(table).upsert(payload, { onConflict: "id" });
  if (error) throw new Error(`${table}: ${error.message}`);
  return payload.length;
}

const backupPath = `${process.env.TEMP}/christmas-wonderland-seed-backup-${Date.now()}.json`;
const { data: probeHotspots } = await supabase.from("village_hotspots").select("*").eq("name", "probe name");
writeFileSync(backupPath, JSON.stringify({ village_hotspots: probeHotspots ?? [] }, null, 2));
if (probeHotspots?.length) {
  const { error } = await supabase.from("village_hotspots").delete().eq("name", "probe name");
  if (error) throw new Error(`pulizia hotspot: ${error.message}`);
  console.log(`hotspot di prova rimossi: ${probeHotspots.length}`);
}

const { data: hotspots, error: hotspotError } = await supabase
  .from("village_hotspots").select("id, day_number").eq("is_active", true);
if (hotspotError) throw new Error(`hotspot: ${hotspotError.message}`);
const hotspotByDay = new Map();
for (const h of hotspots ?? []) {
  if (!hotspotByDay.has(h.day_number)) hotspotByDay.set(h.day_number, h.id);
}

const { data: gifts, error: giftError } = await supabase
  .from("physical_gifts").select("id, day_number").eq("is_active", true);
if (giftError) throw new Error(`regali: ${giftError.message}`);
const giftByDay = new Map((gifts ?? []).map((g) => [g.day_number, g.id]));

console.log("contenuti:", await upsert("physical_contents", contents.map(([day, kind, title, content], i) => ({
  day_number: day,
  hotspot_id: hotspotByDay.get(day) ?? null,
  kind,
  title,
  content,
  password_required: false,
  sort_order: i,
  is_active: true,
  image_url: null,
  category: kind === "clue" ? "Indizio" : kind === "object" ? "Oggetto" : "Ricordo",
  rarity: "comune",
  special_description: "",
  show_silhouette: false,
  clue_group: kind === "clue" ? "Il libro dei ricordi" : null,
  related_content_ids: [],
  activation_conditions: {},
})), "content"));

console.log("messaggi elfi:", await upsert("elf_messages", elfMessages.map(([day, message]) => ({
  day_number: day,
  author: "Nico",
  message,
  is_active: true,
  scheduled_for: null,
  event_key: null,
  image_url: null,
})), "elf"));

console.log("ricordi speciali:", await upsert("memory_entries", memoryEntries.map(([day, placement, title, content]) => ({
  placement,
  kind: "special",
  title,
  description: content.length > 110 ? `${content.slice(0, 107)}…` : content,
  content,
  image_url: null,
  day_number: day,
  is_active: true,
  sort_order: day,
  activation_conditions: {},
})), "memory"));

console.log("simboli:", await upsert("gift_symbols", symbols.map(([day, symbol, , rarity, description]) => ({
  gift_id: giftByDay.get(day) ?? null,
  day_number: day,
  symbol,
  description,
  category: "Simbolo",
  rarity,
  show_silhouette: true,
  is_active: true,
  discovery_conditions: {},
  image_url: null,
})).filter((r) => r.gift_id), "symbol"));

// Sfere reali, una per ogni account presente: il servizio le crea, l'utente
// può solo scoprirle. I nomi non anticipano nulla del finale.
const { data: authUsers, error: userError } = await supabase.auth.admin.listUsers();
if (userError) throw new Error(`utenti: ${userError.message}`);
const sphereSeeds = [
  [1, "Il primo fiocco", "Un piccolo ricordo della prima mattina d'Avvento."],
  [2, "La cassetta delle lettere", "Il posto dove tutto è cominciato."],
  [2, "Il profumo di cannella", "Un profumo che sa di cucina e di casa."],
];
const sphereRows = [];
for (const user of authUsers.users) {
  for (const [day, title, note] of sphereSeeds) {
    sphereRows.push({
      id: stableId(`sphere:${user.id}:${day}:${title}`),
      user_id: user.id,
      title,
      note,
      photo_url: null,
      day_number: day,
      is_unlocked: true,
      unlocked_at: new Date().toISOString(),
      discovered_at: null,
      activation_conditions: {},
    });
  }
}
console.log("sfere:", await upsert("memory_spheres", sphereRows, "spheres"));

const boxId = stableId("final-box:memories");
const { error: boxError } = await supabase.from("final_gift_boxes").upsert({
  id: boxId,
  name: "La scatola dei ricordi",
  description: "Il cofanetto che raccoglie tutti i segni lasciati dal villaggio.",
  image_url: null,
  shape: "book",
  color: "#c41e3a",
  decorations: [],
  symbol: "⭐",
  intro_message: "Hai aperto ventiquattro giorni, uno dopo l'altro. Ora sfoglia il libro e ritrova il villaggio da dove è cominciato.",
  final_message: "Ogni lettera, ogni oggetto e ogni simbolo era un piccolo pezzo di questo viaggio. Il ricordo più bello sei tu che li hai cercati.",
  clues: ["Il primo biglietto nella cassetta", "Il timbro a forma di stella", "La lettera senza indirizzo", "La vetrina che si spegne per ultima"],
  objects: ["La pallina di vetro", "La campanella", "La chiave piccola", "Il fiocco di neve"],
  password_enabled: false,
  password_hint: "",
  opening_sequence: [],
  reveal_day: 24,
  is_active: true,
  physical_gift_id: giftByDay.get(24) ?? null,
}, { onConflict: "id" });
if (boxError) throw new Error(`scatola finale: ${boxError.message}`);
console.log("scatola finale: 1");

console.log("backup:", backupPath);
