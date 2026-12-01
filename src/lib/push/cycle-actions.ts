"use server";

import { requireUser } from "@/lib/auth";
import { runNotificationCycle } from "@/lib/push/dispatch";
import { reportServerError, rethrowIfRedirect } from "@/lib/server-error";

/**
 * Il ciclo notifiche parte anche quando l'utente apre l'app: lo scheduler
 * esterno (GitHub Actions) non è garantito, così le notifiche giornaliere e i
 * promemoria non restano bloccati se un run viene saltato.
 *
 * Chiunque abbia una sessione può richiedere un ciclo, ma l'identità non è
 * dichiarata dal client e valgono sempre finestra oraria, preferenze, dedupe e
 * limite di tentativi: non è quindi possibile inviare più notifiche del dovuto.
 */
export async function triggerNotificationCycleAction(): Promise<{
  ok: boolean;
  sent: number;
}> {
  try {
    await requireUser();
    const summary = await runNotificationCycle();
    return { ok: true, sent: summary.sent };
  } catch (error) {
    rethrowIfRedirect(error);
    reportServerError("push/cycle", error);
    return { ok: false, sent: 0 };
  }
}
