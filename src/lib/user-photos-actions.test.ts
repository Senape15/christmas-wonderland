import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/server-error", () => ({
  reportServerError: vi.fn(() => "errore"),
  rethrowIfRedirect: vi.fn(),
}));

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { deleteUserPhoto, uploadUserPhoto } from "./user-photos-actions";

const user = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" };
const photoId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

let unlockDate: string | null = "2026-11-01T23:00:00Z";
let photoRow: Record<string, unknown> | null = null;
let inserted: Record<string, unknown> | null = null;
let removed: string[][] = [];
let uploaded: { path: string; options: Record<string, unknown> } | null = null;
let deletedId: string | null = null;

function makeForm(day = "1", file?: File) {
  const form = new FormData();
  form.set("day_number", day);
  if (file) form.set("file", file);
  return form;
}

const client = {
  from(table: string) {
    if (table === "advent_days") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: unlockDate ? { unlock_date: unlockDate } : null,
              error: null,
            }),
          }),
        }),
      };
    }
    if (table === "user_photos") {
      return {
        insert: async (values: Record<string, unknown>) => {
          inserted = values;
          return { error: null };
        },
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: photoRow, error: null }),
          }),
        }),
        delete: () => ({
          eq: (_: string, value: string) => {
            deletedId = value;
            return Promise.resolve({ error: null });
          },
        }),
      };
    }
    throw new Error(`Tabella non prevista: ${table}`);
  },
  storage: {
    from: (bucket: string) => ({
      upload: async (path: string, _body: unknown, options: Record<string, unknown>) => {
        expect(bucket).toBe("user-photos");
        uploaded = { path, options };
        return { error: null };
      },
    }),
  },
};

const admin = {
  storage: {
    from: () => ({
      remove: async (paths: string[]) => {
        removed.push(paths);
        return { error: null };
      },
    }),
  },
};

beforeEach(() => {
  unlockDate = "2026-11-01T23:00:00Z";
  photoRow = null;
  inserted = null;
  removed = [];
  uploaded = null;
  deletedId = null;
  vi.mocked(requireUser).mockResolvedValue(user as never);
  vi.mocked(createClient).mockResolvedValue(client as never);
  vi.mocked(createAdminClient).mockResolvedValue(admin as never);
});

describe("uploadUserPhoto", () => {
  it("carica la foto nel percorso dell'utente e salva la riga", async () => {
    const file = new File(["contenuto"], "foto.png", { type: "image/png" });
    const result = await uploadUserPhoto(makeForm("1", file));

    expect(result).toEqual({ ok: true, error: null });
    expect(uploaded?.path).toMatch(new RegExp(`^${user.id}/1/.+\\.png$`));
    expect(inserted).toMatchObject({
      user_id: user.id,
      day_number: 1,
      storage_path: uploaded?.path,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/ricordi");
  });

  it("rifiuta un giorno non ancora sbloccato", async () => {
    unlockDate = "2027-01-01T00:00:00Z";
    const file = new File(["x"], "foto.jpg", { type: "image/jpeg" });

    const result = await uploadUserPhoto(makeForm("1", file));

    expect(result.ok).toBe(false);
    expect(uploaded).toBeNull();
  });

  it("rifiuta un formato non immagine", async () => {
    const file = new File(["x"], "foto.txt", { type: "text/plain" });

    const result = await uploadUserPhoto(makeForm("1", file));

    expect(result.ok).toBe(false);
    expect(result.error).toContain("Formato non supportato");
    expect(uploaded).toBeNull();
  });
});

describe("deleteUserPhoto", () => {
  it("cancella solo una foto dell'utente della sessione", async () => {
    photoRow = { user_id: user.id, storage_path: `${user.id}/1/foto.png` };

    const result = await deleteUserPhoto(photoId);

    expect(result).toEqual({ ok: true, error: null });
    expect(deletedId).toBe(photoId);
    expect(removed[0]).toEqual([`${user.id}/1/foto.png`]);
  });

  it("rifiuta una foto di un altro utente", async () => {
    photoRow = { user_id: "altro-utente", storage_path: "altro/1/foto.png" };

    const result = await deleteUserPhoto(photoId);

    expect(result.ok).toBe(false);
    expect(deletedId).toBeNull();
    expect(removed).toEqual([]);
  });
});
