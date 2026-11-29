"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { reportServerError, rethrowIfRedirect } from "@/lib/server-error";

/**
 * Upload delle foto personali. L'identità arriva sempre dalla sessione: il
 * client non può dichiarare `user_id`. I file vanno in un bucket privato e
 * le righe `user_photos` sono protette da RLS.
 */

export interface PhotoActionResult {
  ok: boolean;
  error: string | null;
}

const MAX_BYTES = 5 * 1024 * 1024;
const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function fail(error: unknown): PhotoActionResult {
  return { ok: false, error: reportServerError("user-photos", error) };
}

function handleError(error: unknown): PhotoActionResult {
  rethrowIfRedirect(error);
  return fail(error);
}

const daySchema = z.coerce.number().int().min(1).max(24);

export async function uploadUserPhoto(
  formData: FormData
): Promise<PhotoActionResult> {
  const user = await requireUser();

  try {
    const day = daySchema.safeParse(formData.get("day_number"));
    if (!day.success) {
      return { ok: false, error: "Seleziona un giorno valido." };
    }

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, error: "Seleziona un'immagine da caricare." };
    }
    if (file.size > MAX_BYTES) {
      return { ok: false, error: "L'immagine supera 5 MB." };
    }
    const extension = MIME_EXTENSIONS[file.type];
    if (!extension) {
      return { ok: false, error: "Formato non supportato (JPEG, PNG, WebP, GIF)." };
    }

    const supabase = await createClient();
    const { data: adventDay, error: dayError } = await supabase
      .from("advent_days")
      .select("unlock_date")
      .eq("day_number", day.data)
      .maybeSingle();
    if (dayError) return fail(dayError);
    if (!adventDay || new Date(adventDay.unlock_date).getTime() > Date.now()) {
      return { ok: false, error: "Questo giorno non è ancora sbloccato." };
    }

    const path = `${user.id}/${day.data}/${randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("user-photos")
      .upload(path, await file.arrayBuffer(), {
        contentType: file.type,
        upsert: false,
      });
    if (uploadError) return fail(uploadError);

    const { error: insertError } = await supabase.from("user_photos").insert({
      user_id: user.id,
      day_number: day.data,
      storage_path: path,
    });
    if (insertError) {
      // Non lasciare un file orfano se la riga non viene scritta.
      const admin = await createAdminClient();
      await admin.storage.from("user-photos").remove([path]);
      return fail(insertError);
    }

    revalidatePath("/dashboard/ricordi");
    return { ok: true, error: null };
  } catch (error) {
    return handleError(error);
  }
}

export async function deleteUserPhoto(
  photoId: string
): Promise<PhotoActionResult> {
  const user = await requireUser();

  try {
    const parsed = z.string().uuid().safeParse(photoId);
    if (!parsed.success) return { ok: false, error: "Foto non valida." };

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("user_photos")
      .select("user_id, storage_path")
      .eq("id", parsed.data)
      .maybeSingle();
    if (error) return fail(error);
    if (!data || data.user_id !== user.id) {
      return { ok: false, error: "Foto non trovata." };
    }

    const { error: deleteError } = await supabase
      .from("user_photos")
      .delete()
      .eq("id", parsed.data);
    if (deleteError) return fail(deleteError);

    const admin = await createAdminClient();
    await admin.storage.from("user-photos").remove([String(data.storage_path)]);

    revalidatePath("/dashboard/ricordi");
    return { ok: true, error: null };
  } catch (error) {
    return handleError(error);
  }
}
