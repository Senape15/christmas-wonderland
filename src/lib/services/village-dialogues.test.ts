import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import { getVillageDialogues, getVillageSpeakers, openGiftLine } from "./village-dialogues";
import { getStoryMission } from "@/lib/story/missions";
import type { CurrentUser } from "@/lib/auth";
import type { HotspotKind, VillageData } from "@/types/village";

const user: CurrentUser = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "a@example.com",
  role: "user",
  name: "A",
  avatar_url: null,
};

function hotspot(kind: HotspotKind, dayNumber: number | null, state: "available" | "locked") {
  return {
    id: `h-${kind}`,
    zoneSlug: "piazza-centrale",
    slug: kind,
    name: kind,
    kind,
    x: 50,
    y: 50,
    dayNumber,
    state,
    hint: "",
    lockedHint: "",
    nicoMessage: "",
    nicoExpression: "curious" as const,
    sortOrder: 0,
  };
}

const village: VillageData = {
  zones: [],
  hotspots: [hotspot("tree", 1, "available"), hotspot("fountain", null, "locked")],
  phase: "in-corso",
  starLit: false,
  hasDatabaseMapping: true,
};

let completions: Record<string, unknown>[] = [];
let gifts: Record<string, unknown>[] = [];

function builder(table: string) {
  const data =
    table === "user_story_mission_completions"
      ? completions
      : table === "physical_gifts"
        ? gifts
        : [];
  const chain: Record<string, unknown> = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    then: (resolve: (value: unknown) => unknown) => resolve({ data, error: null }),
  };
  return chain;
}

beforeEach(() => {
  vi.mocked(createClient).mockClear();
  completions = [];
  gifts = [{ day_number: 1, name: "Pacco 17", sort_order: 1 }];
  vi.mocked(createClient).mockResolvedValue({ from: (t: string) => builder(t) } as never);
});

describe("frasi del villaggio dalla storia", () => {
  it("prima di aiutare: il cittadino racconta il problema e Nico rassicura", async () => {
    const mission = getStoryMission(1)!;
    const dialogues = await getVillageDialogues(user, village);

    expect(dialogues.tree).toEqual([
      ["npc", mission.dialogue],
      ["nico", `Calma, ci penso io! ${mission.problem}`],
    ]);
  });

  it("dopo la scelta: il cittadino risponde e Nico dice quale pacco aprire", async () => {
    completions = [{ day_number: 1, choice_id: "1b" }];
    const dialogues = await getVillageDialogues(user, village);

    expect(dialogues.tree?.[0]).toEqual([
      "npc",
      expect.stringContaining("Insieme faremo prima"),
    ]);
    expect(dialogues.tree?.[1]).toEqual(["nico", "Ottimo lavoro! Ora apri: Pacco 17."]);
  });

  it("senza regalo configurato usa una frase generica", async () => {
    completions = [{ day_number: 1, choice_id: "1a" }];
    gifts = [];
    const dialogues = await getVillageDialogues(user, village);
    expect(dialogues.tree?.[1]).toEqual([
      "nico",
      "Ottimo lavoro! Ora puoi aprire la sorpresa di oggi.",
    ]);
  });

  it("non manda nulla per i luoghi dei giorni non sbloccati", async () => {
    const dialogues = await getVillageDialogues(user, village);
    expect(dialogues.fountain).toBeUndefined();
  });

  it("non interroga il database se non c'è nessun luogo sbloccato", async () => {
    const dialogues = await getVillageDialogues(user, {
      ...village,
      hotspots: [hotspot("fountain", null, "locked")],
    });
    expect(dialogues).toEqual({});
    expect(createClient).not.toHaveBeenCalled();
  });

  it("l'ultimo giorno parla Nico e rivela la verità solo se sbloccato", async () => {
    const day24: VillageData = { ...village, hotspots: [hotspot("shore-lantern", 24, "available")] };
    const dialogues = await getVillageDialogues(user, day24);
    expect(dialogues["shore-lantern"]?.[0]?.[0]).toBe("nico");
  });
});

describe("openGiftLine", () => {
  it("elenca più pacchi con la congiunzione", () => {
    expect(openGiftLine(["Pacco 3", "Pacco 9"])).toBe("Ottimo lavoro! Ora apri: Pacco 3 e Pacco 9.");
    expect(openGiftLine(["A", "B", "C"])).toBe("Ottimo lavoro! Ora apri: A, B e C.");
  });
});

describe("getVillageSpeakers", () => {
  it("indica il cittadino della missione per i luoghi sbloccati", () => {
    expect(getVillageSpeakers(village)).toEqual({
      tree: { name: "Marta", role: "La postina", key: "marta" },
    });
  });

  it("non indica nessuno per Nico (giorno 24) e per i giorni futuri", () => {
    const speakers = getVillageSpeakers({
      ...village,
      hotspots: [hotspot("shore-lantern", 24, "available"), hotspot("fountain", null, "locked")],
    });
    expect(speakers).toEqual({});
  });

  it("raggruppa «Tutti gli abitanti» in un solo oratore", () => {
    const speakers = getVillageSpeakers({ ...village, hotspots: [hotspot("bridge", 23, "available")] });
    expect(speakers.bridge).toEqual({ name: "Gli abitanti", role: "Il villaggio", key: "abitanti" });
  });
});
