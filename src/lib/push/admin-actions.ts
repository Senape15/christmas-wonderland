"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { reportServerError, rethrowIfRedirect } from "@/lib/server-error";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  dispatchNotificationNow,
  runNotificationCycle,
  sendTestNotificationToUser,
} from "@/lib/push/dispatch";
import type { PushResult } from "@/types/notifications";

/**
 * Azioni amministrative di invio.
 *
 * Ogni funzione richiama requireAdmin(): la semplice presenza della pagina
 * /admin/notifications non è una protezione sufficiente.
 */

const idSchema = z.string().uuid();

export interface AdminSendResult extends PushResult {
  sent?: number;
}

export async function adminSendNotificationNow(
  notificationId: string,
  resend = false
): Promise<AdminSendResult> {
  try {
    await requireAdmin();
    const parsed = idSchema.safeParse(notificationId);
    if (!parsed.success) return { ok: false, error: "Notifica non valida." };

    const result = await dispatchNotificationNow(parsed.data, { resend });
    revalidatePath("/admin/notifications");
    return {
      ok: result.ok,
      error: result.error,
      message: result.message,
      sent: result.sent,
    };
  } catch (error) {
    rethrowIfRedirect(error);
    return {
      ok: false,
      error: reportServerError("push/admin-actions", error),
    };
  }
}

export async function adminSendTestNotification(): Promise<AdminSendResult> {
  try {
    const user = await requireAdmin();
    const result = await sendTestNotificationToUser(user.id);
    revalidatePath("/admin/notifications");
    return { ok: result.ok, error: result.error, message: result.message };
  } catch (error) {
    rethrowIfRedirect(error);
    return {
      ok: false,
      error: reportServerError("push/admin-actions", error),
    };
  }
}

export async function adminRunNotificationCycle(): Promise<AdminSendResult> {
  try {
    await requireAdmin();
    const summary = await runNotificationCycle();

    if (!summary.configured) {
      return {
        ok: false,
        error:
          "Chiavi VAPID non configurate: nessuna notifica può essere inviata.",
      };
    }

    revalidatePath("/admin/notifications");
    return {
      ok: true,
      error: null,
      message: `Ciclo completato: ${summary.sent} inviate, ${summary.failed} fallite, ${summary.skipped} saltate, ${summary.expired} dispositivi scaduti.`,
      sent: summary.sent,
    };
  } catch (error) {
    rethrowIfRedirect(error);
    return {
      ok: false,
      error: reportServerError("push/admin-actions", error),
    };
  }
}

const dailyConfigSchema = z.object({
  dayNumber: z.number().int().min(1).max(24),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(500),
  reminderBody: z.string().trim().min(1).max(500),
  isActive: z.boolean(),
});

export type DailyConfigInput = z.infer<typeof dailyConfigSchema>;

/** Salva i testi di una notifica giornaliera prima del prossimo ciclo. */
export async function adminSaveDailyNotificationConfig(
  input: DailyConfigInput
): Promise<PushResult> {
  try {
    await requireAdmin();
    const parsed = dailyConfigSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Dati non validi." };

    const supabase = await createAdminClient();
    const { error } = await supabase.from("daily_notification_configs").upsert(
      {
        day_number: parsed.data.dayNumber,
        title: parsed.data.title,
        body: parsed.data.body,
        reminder_body: parsed.data.reminderBody,
        is_active: parsed.data.isActive,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "day_number" }
    );
    if (error) return { ok: false, error: error.message };

    revalidatePath("/admin/notifications");
    return {
      ok: true,
      error: null,
      message: `Notifica del giorno ${parsed.data.dayNumber} aggiornata.`,
    };
  } catch (error) {
    rethrowIfRedirect(error);
    return { ok: false, error: reportServerError("push/admin-actions", error) };
  }
}

/** Torna ai testi predefiniti per un giorno. */
export async function adminResetDailyNotificationConfig(
  dayNumber: number
): Promise<PushResult> {
  try {
    await requireAdmin();
    const parsed = z.number().int().min(1).max(24).safeParse(dayNumber);
    if (!parsed.success) return { ok: false, error: "Giorno non valido." };

    const supabase = await createAdminClient();
    const { error } = await supabase
      .from("daily_notification_configs")
      .delete()
      .eq("day_number", parsed.data);
    if (error) return { ok: false, error: error.message };

    revalidatePath("/admin/notifications");
    return {
      ok: true,
      error: null,
      message: `Giorno ${parsed.data}: ripristinati i testi predefiniti.`,
    };
  } catch (error) {
    rethrowIfRedirect(error);
    return { ok: false, error: reportServerError("push/admin-actions", error) };
  }
}
