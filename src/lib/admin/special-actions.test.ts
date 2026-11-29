import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/admin/passwords", () => ({ hashPassword: vi.fn(() => "hash-servizio") }));
vi.mock("@/lib/services/capabilities", () => ({ detectPhase6Capabilities: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { detectPhase6Capabilities } from "@/lib/services/capabilities";
import {
  saveFinalBox,
  setPhysicalPassword,
} from "./special-actions";

let existingPassword: { content_id: string } | null = { content_id: "content-1" };
let existingBox: { id: string; password_hash: string | null } | null = null;
let upserts: { table: string; values: Record<string, unknown> }[] = [];
let writes: { table: string; values: Record<string, unknown> }[] = [];

const supabase = {
  from(table: string) {
    if (table === "physical_passwords") {
      return {
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: existingPassword, error: null }) }),
        }),
        upsert: async (values: Record<string, unknown>) => {
          upserts.push({ table, values });
          return { error: null };
        },
      };
    }
    if (table === "final_gift_boxes") {
      return {
        select: () => ({
          order: () => ({
            limit: () => ({
              maybeSingle: async () => ({ data: existingBox, error: null }),
            }),
          }),
        }),
        insert: async (values: Record<string, unknown>) => {
          writes.push({ table, values });
          return { error: null };
        },
        update: (values: Record<string, unknown>) => ({
          eq: async () => {
            writes.push({ table, values });
            return { error: null };
          },
        }),
      };
    }
    throw new Error(`Tabella non prevista nel mock: ${table}`);
  },
};

const passwordInput = {
  contentId: "11111111-1111-4111-8111-111111111111",
  password: "",
  hint: "Suggerimento",
  successMessage: "Bravo",
  maxAttempts: null,
  isActive: true,
};

const boxInput = {
  name: "Scatola finale",
  description: "",
  image_url: null,
  shape: "chest",
  color: "#c41e3a",
  decorations: "[]",
  symbol: null,
  intro_message: "",
  clues: "[]",
  objects: "[]",
  password_enabled: false,
  password: "",
  password_hint: "",
  opening_sequence: "[]",
  final_message: "",
  reveal_day: 24,
  is_active: true,
};

beforeEach(() => {
  existingPassword = { content_id: passwordInput.contentId };
  existingBox = null;
  upserts = [];
  writes = [];
  vi.mocked(createAdminClient).mockResolvedValue(supabase as never);
  vi.mocked(requireAdmin).mockResolvedValue(undefined as never);
  vi.mocked(detectPhase6Capabilities).mockResolvedValue({
    ready: true,
    memoryEntries: true,
    diaryEvents: true,
    collectibleMetadata: true,
    sphereDiscoveryTimestamps: true,
    finalBoxGiftLink: true,
  });
});

describe("setPhysicalPassword", () => {
  it("lascia vuoto il campo password per non sostituire l'hash esistente", async () => {
    const result = await setPhysicalPassword(passwordInput);

    expect(result.ok).toBe(true);
    expect(upserts).toHaveLength(1);
    expect(upserts[0].values).not.toHaveProperty("password_hash");
    expect(upserts[0].values).toMatchObject({ hint: "Suggerimento", is_active: true });
  });

  it("rifiuta un salvataggio vuoto quando non esiste ancora una password", async () => {
    existingPassword = null;
    const result = await setPhysicalPassword(passwordInput);

    expect(result.ok).toBe(false);
    expect(result.error).toContain("Inserisci una password");
    expect(upserts).toEqual([]);
  });

  it("hasha una nuova password quando viene inserita", async () => {
    const result = await setPhysicalPassword({ ...passwordInput, password: "segretone" });

    expect(result.ok).toBe(true);
    expect(upserts[0].values).toMatchObject({ password_hash: "hash-servizio" });
  });
});

describe("saveFinalBox", () => {
  it("rifiuta una scatola protetta senza password configurata", async () => {
    const result = await saveFinalBox({ ...boxInput, password_enabled: true });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("richiede una password");
    expect(writes).toEqual([]);
  });

  it("accetta la protezione se esiste già un hash", async () => {
    existingBox = { id: "box-1", password_hash: "hash-esistente" };
    const result = await saveFinalBox({ ...boxInput, password_enabled: true });

    expect(result.ok).toBe(true);
    expect(writes[0].values).toMatchObject({ password_enabled: true });
    expect(writes[0].values).not.toHaveProperty("password_hash");
  });

  it("non trasforma in lista vuota un JSON non valido", async () => {
    const result = await saveFinalBox({ ...boxInput, decorations: '{"non":"una lista"}' });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("lista");
    expect(writes).toEqual([]);
  });
});
