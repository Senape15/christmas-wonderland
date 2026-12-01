import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { CurrentUser } from "@/lib/auth";
import {
  getStoryMission,
  getStoryMissionChoice,
  getStorySpeaker,
  type StorySpeaker,
} from "@/lib/story/missions";
import type {
  VillageData,
  VillageDialogueLine,
  VillageDialogues,
} from "@/types/village";

/**
 * Frasi del villaggio, costruite dalla storia (missioni narrative).
 *
 * Prima di aiutare il cittadino:
 *   1. il cittadino racconta il suo problema;
 *   2. Nico lo rassicura e indica cosa fare.
 * Dopo aver scelto la soluzione (missione completata):
 *   1. il cittadino ringrazia (risposta alla scelta fatta);
 *   2. Nico dice quale pacco aprire.
 *
 * Sicurezza: il payload del villaggio ha già tolto `dayNumber` ai luoghi dei
 * giorni futuri, quindi nessun testo di giorni non sbloccati lascia il server.
 */
export async function getVillageDialogues(
  user: CurrentUser,
  village: VillageData
): Promise<VillageDialogues> {
  const unlocked = village.hotspots.filter((hotspot) => hotspot.dayNumber !== null);
  if (unlocked.length === 0) return {};

  const client = await createClient();
  const [completionsResult, giftsResult] = await Promise.all([
    client
      .from("user_story_mission_completions")
      .select("day_number, choice_id")
      .eq("user_id", user.id),
    client
      .from("physical_gifts")
      .select("day_number, name, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  const choiceByDay = new Map<number, string>();
  for (const row of completionsResult.data ?? []) {
    choiceByDay.set(Number(row.day_number), String(row.choice_id ?? ""));
  }

  const giftsByDay = new Map<number, string[]>();
  for (const row of giftsResult.data ?? []) {
    const day = Number(row.day_number);
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (!name) continue;
    giftsByDay.set(day, [...(giftsByDay.get(day) ?? []), name]);
  }

  const dialogues: VillageDialogues = {};

  for (const hotspot of unlocked) {
    const day = hotspot.dayNumber as number;
    const mission = getStoryMission(day);
    if (!mission) continue;

    const speaker: VillageDialogueLine[0] = mission.citizen.startsWith("Nico")
      ? "nico"
      : "npc";
    const choiceId = choiceByDay.get(day);
    const choice = choiceId ? getStoryMissionChoice(day, choiceId) : null;

    const lines: VillageDialogueLine[] = choice
      ? [
          ["npc", choice.response],
          ["nico", openGiftLine(giftsByDay.get(day) ?? [])],
        ]
      : [
          [speaker, mission.dialogue],
          ["nico", `Calma, ci penso io! ${mission.problem}`],
        ];

    dialogues[hotspot.kind] = lines;
  }

  return dialogues;
}

/** «Ora apri il Pacco 17.» — il nome arriva dal database (admin › Regali fisici). */
export function openGiftLine(names: readonly string[]): string {
  if (names.length === 0) return "Ottimo lavoro! Ora puoi aprire la sorpresa di oggi.";
  const list =
    names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
  return `Ottimo lavoro! Ora apri: ${list}.`;
}

/**
 * Chi parla in ogni luogo sbloccato (nome, ruolo, aspetto): il cittadino della
 * missione del giorno, così il nome sopra il fumetto coincide con il dialogo.
 * Solo giorni già sbloccati: gli altri luoghi non compaiono.
 */
export function getVillageSpeakers(village: VillageData): Record<string, StorySpeaker> {
  const speakers: Record<string, StorySpeaker> = {};
  for (const hotspot of village.hotspots) {
    if (hotspot.dayNumber === null) continue;
    const speaker = getStorySpeaker(hotspot.dayNumber);
    if (speaker) speakers[hotspot.kind] = speaker;
  }
  return speakers;
}
