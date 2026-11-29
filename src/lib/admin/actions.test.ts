import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/services/capabilities", () => ({
  detectPhase6Capabilities: vi.fn(),
  detectPushCapabilities: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { createAdminClient } from "@/lib/supabase/admin";
import { detectPhase6Capabilities, detectPushCapabilities } from "@/lib/services/capabilities";
import { adminSave } from "./actions";
import { defaultFormValues, getResource } from "./resources";

let inserted: Record<string, unknown> | null = null;
let insertError: unknown = null;

const supabase = {
  from: () => ({
    insert: (values: Record<string, unknown>) => {
      inserted = values;
      return Promise.resolve({ error: insertError });
    },
    update: () => ({ eq: () => Promise.resolve({ error: insertError }) }),
  }),
};

beforeEach(() => {
  inserted = null;
  insertError = null;
  vi.mocked(createAdminClient).mockResolvedValue(supabase as never);
  vi.mocked(detectPhase6Capabilities).mockResolvedValue({
    ready: true,
    memoryEntries: true,
    diaryEvents: true,
    collectibleMetadata: true,
    sphereDiscoveryTimestamps: true,
    finalBoxGiftLink: true,
  });
  vi.mocked(detectPushCapabilities).mockResolvedValue({
    ready: true,
    preferences: true,
    subscriptions: true,
  });
});

describe("adminSave", () => {
  it("sostituisce i NULL dei campi con default DB prima dell'INSERT", async () => {
    const result = await adminSave("scheduled_notifications", null, {
      title: "Promemoria",
      body: "Testo",
      kind: "special",
      audience: null,
      url: null,
      conditions: null,
      dedupe_key: "",
      day_number: null,
    });

    expect(result).toEqual({ ok: true, error: null });
    expect(inserted).toMatchObject({
      title: "Promemoria",
      body: "Testo",
      kind: "special",
      audience: "all",
      url: "/dashboard",
      conditions: {},
      // L'indice univoco parziale su dedupe_key non tollera la stringa vuota.
      dedupe_key: null,
    });
    expect(inserted).not.toHaveProperty("status");
  });

  it("converte i testi vuoti in stringa vuota, non in NULL", async () => {
    const result = await adminSave("advent_days", null, {
      day_number: 1,
      title: "Giorno 1",
      description: null,
      unlock_date: "2026-12-01T00:00:00Z",
    });

    expect(result).toEqual({ ok: true, error: null });
    expect(inserted).toMatchObject({ day_number: 1, description: "" });
  });

  it("converte l'orario Europe/Rome del form in istante UTC", async () => {
    const result = await adminSave("scheduled_notifications", null, {
      title: "Promemoria",
      body: "Testo",
      kind: "special",
      audience: "all",
      url: "/dashboard",
      scheduled_for: "2026-12-05T09:00",
    });

    expect(result).toEqual({ ok: true, error: null });
    expect(inserted).toMatchObject({ scheduled_for: "2026-12-05T08:00:00.000Z" });
  });

  it("crea un regalo con i default NOT NULL invece di null", async () => {
    const resource = getResource("physical_gifts", { phase6: true })!;
    const form = defaultFormValues(resource);
    const payload = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        value === "" ? null : value,
      ])
    );
    Object.assign(payload, {
      name: "Regalo di prova",
      day_number: "2",
      location_id: "85083443-bca6-46d7-b6de-507c9ba70ef2",
    });

    const result = await adminSave("physical_gifts", null, payload);

    expect(result).toEqual({ ok: true, error: null });
    expect(inserted).toMatchObject({
      name: "Regalo di prova",
      day_number: 2,
      preparation_status: "da_preparare",
      sort_order: 0,
      is_active: true,
    });
    for (const value of Object.values(inserted!)) {
      expect(value).not.toBeNull();
    }
  });

  it("rifiuta un orario inesistente nel fuso Europe/Rome", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const result = await adminSave("scheduled_notifications", null, {
      title: "Promemoria",
      body: "Testo",
      kind: "special",
      scheduled_for: "2026-03-29T02:30",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("Data/ora non valida in Programmata il");
    expect(inserted).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });

  it("spiega gli errori di duplicato nei form (stesso giorno e luogo)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    insertError = { code: "23505", message: 'duplicate key value violates unique constraint "physical_gifts_location_day_unique"' };

    const result = await adminSave("scheduled_notifications", null, {
      title: "Promemoria",
      body: "Testo",
      kind: "special",
      audience: "all",
      url: "/dashboard",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("Esiste già un elemento");
    expect(log).toHaveBeenCalled();
  });

  it("restituisce il messaggio reale degli errori Supabase (oggetti semplici)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    insertError = {
      code: "23502",
      message:
        'null value in column "conditions" of relation "scheduled_notifications" violates not-null constraint',
    };

    const result = await adminSave("scheduled_notifications", null, {
      title: "Promemoria",
      body: "Testo",
      kind: "special",
      audience: "all",
      url: "/dashboard",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("Campo obbligatorio mancante");
    expect(log).toHaveBeenCalledWith(
      "[admin/actions] errore originale",
      expect.objectContaining({ code: "23502" })
    );
  });
});
