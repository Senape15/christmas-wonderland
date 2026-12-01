"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminResetDailyNotificationConfig,
  adminRunNotificationCycle,
  adminSaveDailyNotificationConfig,
  adminSendNotificationNow,
  adminSendTestNotification,
} from "@/lib/push/admin-actions";
import { NOTIFICATION_STATUS_OPTIONS } from "@/lib/admin/resources";
import { cn } from "@/lib/utils";
import type {
  AdminSendResult,
  DailyConfigInput,
} from "@/lib/push/admin-actions";
import {
  NOTIFICATION_KIND_LABELS,
  type DailyNotificationConfigView,
  type NotificationOpsSnapshot,
  type ScheduledNotificationView,
} from "@/types/notifications";
import { ConfirmDialog } from "./ui";

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("it-IT", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Rome",
  }).format(date);
}

const STATUS_STYLES: Record<string, string> = {
  sent: "bg-pine-600/25 text-pine-200",
  pending: "bg-gold/15 text-gold-light",
  sending: "bg-gold/15 text-gold-light",
  failed: "bg-christmas-red/20 text-christmas-red-light",
  skipped: "bg-cream-300/10 text-cream-200/70",
};

/** Etichette condivise con il registro risorse (stessi valori DB). */
const STATUS_LABELS: Record<string, string> = Object.fromEntries(
  NOTIFICATION_STATUS_OPTIONS.map((option) => [option.value, option.label])
);

function kindLabel(kind: string): string {
  return NOTIFICATION_KIND_LABELS[kind as keyof typeof NOTIFICATION_KIND_LABELS] ?? kind;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        STATUS_STYLES[status] ?? STATUS_STYLES.skipped
      )}
    >
      {STATUS_LABELS[status] ?? "Sconosciuto"}
    </span>
  );
}

export function NotificationConsole({
  snapshot,
}: {
  snapshot: NotificationOpsSnapshot;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(
    null
  );
  const [resendRow, setResendRow] = useState<ScheduledNotificationView | null>(null);
  const [dailyDay, setDailyDay] = useState(1);

  const run = async (key: string, action: () => Promise<AdminSendResult>) => {
    setBusy(key);
    setFeedback(null);
    try {
      const result = await action();
      setFeedback({
        tone: result.ok ? "success" : "error",
        text:
          result.message ||
          result.error ||
          (result.ok ? "Operazione completata." : "Operazione non riuscita."),
      });
      if (result.ok) router.refresh();
    } catch {
      setFeedback({
        tone: "error",
        text: "Si è verificato un errore durante l'operazione. Riprova tra qualche istante.",
      });
    } finally {
      setBusy(null);
    }
  };

  const disabled = busy !== null || !snapshot.migrationReady;

  return (
    <section className="space-y-5 rounded-2xl border border-cream-300/15 bg-pine-900/40 p-5">
      <div>
        <h2 className="font-display text-xl font-semibold text-cream-50">
          Invio e stato delle notifiche
        </h2>
        <p className="mt-1 text-sm text-cream-200/60">
          Il ciclo può essere eseguito manualmente qui o richiamato dallo
          scheduler esterno su <code className="rounded bg-pine-950/60 px-1">POST /api/push/cron</code>.
        </p>
      </div>

      {!snapshot.migrationReady && (
        <p
          role="status"
          className="rounded-xl border border-ice-300/35 bg-ice-900/40 px-4 py-3 text-sm text-ice-200"
        >
          Esegui la migrazione{" "}
          <code className="rounded bg-pine-950/60 px-1">007_push_notifications.sql</code>{" "}
          per attivare preferenze, stato e log di consegna.
        </p>
      )}

      {snapshot.migrationReady && !snapshot.pushConfigured && (
        <p
          role="status"
          className="rounded-xl border border-christmas-red/40 bg-christmas-red/10 px-4 py-3 text-sm text-cream-100"
        >
          <strong className="font-semibold">Delivery disattivato:</strong> imposta{" "}
          <code className="rounded bg-pine-950/60 px-1">NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>,{" "}
          <code className="rounded bg-pine-950/60 px-1">VAPID_PRIVATE_KEY</code> e{" "}
          <code className="rounded bg-pine-950/60 px-1">VAPID_SUBJECT</code>. Nessuna
          notifica verrà inviata finché mancano.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-cream-300/10 bg-pine-950/40 px-4 py-3">
          <p className="text-[11px] uppercase tracking-wide text-cream-200/45">
            Dispositivi attivi
          </p>
          <p className="mt-1 text-2xl font-semibold text-gold-light">
            {snapshot.activeSubscriptions}
          </p>
        </div>
        <div className="rounded-xl border border-cream-300/10 bg-pine-950/40 px-4 py-3">
          <p className="text-[11px] uppercase tracking-wide text-cream-200/45">
            Utenti registrati
          </p>
          <p className="mt-1 text-2xl font-semibold text-gold-light">
            {snapshot.activeUsers}
          </p>
        </div>
        <div className="rounded-xl border border-cream-300/10 bg-pine-950/40 px-4 py-3">
          <p className="text-[11px] uppercase tracking-wide text-cream-200/45">
            VAPID
          </p>
          <p
            className={cn(
              "mt-1 text-sm font-semibold",
              snapshot.pushConfigured ? "text-pine-200" : "text-christmas-red-light"
            )}
          >
            {snapshot.pushConfigured ? "Configurate" : "Mancanti"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => run("cycle", adminRunNotificationCycle)}
          disabled={disabled}
          className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-pine-950 hover:bg-gold-light disabled:opacity-50"
        >
          {busy === "cycle" ? "Ciclo in corso…" : "Esegui ciclo di invio"}
        </button>
        <button
          type="button"
          onClick={() => run("test", adminSendTestNotification)}
          disabled={disabled || !snapshot.pushConfigured}
          className="rounded-lg border border-cream-300/25 px-4 py-2 text-sm text-cream-100 hover:bg-cream-50/10 disabled:opacity-50"
        >
          {busy === "test" ? "Invio…" : "Invia notifica di prova a me"}
        </button>
      </div>

      {feedback && (
        <p
          role={feedback.tone === "error" ? "alert" : "status"}
          aria-live={feedback.tone === "error" ? "assertive" : "polite"}
          className={cn(
            "rounded-xl border px-4 py-3 text-sm",
            feedback.tone === "success"
              ? "border-pine-300/40 bg-pine-700/20 text-cream-100"
              : "border-christmas-red/40 bg-christmas-red/10 text-cream-100"
          )}
        >
          {feedback.text}
        </p>
      )}

      {snapshot.lastError && (
        <p className="rounded-xl border border-christmas-red/30 bg-christmas-red/5 px-4 py-2 text-xs text-cream-200/80">
          Ultimo errore registrato: {snapshot.lastError}
        </p>
      )}

      <details className="rounded-xl border border-gold/25 bg-pine-950/30 px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-gold-light">
          Notifiche giornaliere · modifica i testi prima dell&apos;invio
        </summary>
        <div className="mt-3 space-y-3">
          {!snapshot.dailyConfigReady ? (
            <p className="text-xs text-cream-200/70">
              Applica la migrazione{" "}
              <code className="rounded bg-pine-950/60 px-1">014_daily_notification_configs.sql</code>{" "}
              per poter personalizzare i testi.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1" aria-label="Giorno della notifica">
                {snapshot.dailyConfigs.map((config) => (
                  <button
                    key={config.dayNumber}
                    type="button"
                    onClick={() => setDailyDay(config.dayNumber)}
                    aria-pressed={dailyDay === config.dayNumber}
                    className={cn(
                      "h-8 w-8 rounded-md border text-xs transition-colors",
                      dailyDay === config.dayNumber
                        ? "border-gold bg-gold/20 text-gold-light"
                        : config.customized
                          ? "border-gold/40 text-cream-100"
                          : "border-cream-300/15 text-cream-200/60 hover:border-gold/40"
                    )}
                    title={config.customized ? `Giorno ${config.dayNumber} · personalizzata` : `Giorno ${config.dayNumber}`}
                  >
                    {config.dayNumber}
                  </button>
                ))}
              </div>
              {(() => {
                const config = snapshot.dailyConfigs.find(
                  (item) => item.dayNumber === dailyDay
                );
                if (!config) return null;
                return (
                  <DailyConfigEditor
                    key={`${config.dayNumber}-${config.updatedAt ?? "default"}`}
                    config={config}
                    disabled={disabled}
                    onSave={(values) =>
                      run("daily-save", () =>
                        adminSaveDailyNotificationConfig({
                          dayNumber: config.dayNumber,
                          ...values,
                        } as DailyConfigInput)
                      )
                    }
                    onReset={() =>
                      run("daily-reset", () =>
                        adminResetDailyNotificationConfig(config.dayNumber)
                      )
                    }
                  />
                );
              })()}
            </>
          )}
        </div>
      </details>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-cream-100">
          Notifiche configurate
        </h3>
        {snapshot.scheduled.length === 0 ? (
          <p className="rounded-xl border border-cream-300/10 bg-pine-950/30 px-4 py-3 text-sm text-cream-200/60">
            Nessuna notifica. Creane una qui sotto: potrai inviarla subito o
            programmarla.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-cream-300/15">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-pine-950/70 text-[11px] uppercase tracking-wider text-cream-200/50">
                <tr>
                  <th className="px-4 py-3 font-medium">Titolo</th>
                  <th className="px-4 py-3 font-medium">Tipo</th>
                  <th className="px-4 py-3 font-medium">Programmata</th>
                  <th className="px-4 py-3 font-medium">Stato</th>
                  <th className="px-4 py-3 font-medium">Inviati</th>
                  <th className="px-4 py-3 text-right font-medium">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-300/10">
                {snapshot.scheduled.map((row) => (
                  <tr key={row.id} className="hover:bg-cream-50/[0.03]">
                    <td className="px-4 py-3 align-top">
                      <p className="text-cream-100">{row.title}</p>
                      {row.lastError && (
                        <p className="mt-0.5 text-[11px] text-christmas-red-light/80">
                          {row.lastError}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-cream-200/70">{kindLabel(row.kind)}</td>
                    <td className="px-4 py-3 text-cream-200/70">
                      {formatDate(row.scheduledFor)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-cream-200/70">{row.recipients}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {row.status === "sent" ? (
                        <button
                          type="button"
                          disabled={disabled || !snapshot.pushConfigured}
                          onClick={() => setResendRow(row)}
                          className="rounded-md px-2 py-1 text-xs text-gold-light hover:bg-gold/10 disabled:opacity-50"
                        >
                          {busy === `send-${row.id}` ? "Invio…" : "Reinvia"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={disabled || !snapshot.pushConfigured}
                          onClick={() =>
                            run(`send-${row.id}`, () => adminSendNotificationNow(row.id))
                          }
                          className="rounded-md px-2 py-1 text-xs text-gold-light hover:bg-gold/10 disabled:opacity-50"
                        >
                          {busy === `send-${row.id}` ? "Invio…" : "Invia ora"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-cream-100">
          Ultime consegne
        </h3>
        {snapshot.deliveries.length === 0 ? (
          <p className="rounded-xl border border-cream-300/10 bg-pine-950/30 px-4 py-3 text-sm text-cream-200/60">
            Nessuna consegna registrata.
          </p>
        ) : (
          <ul className="space-y-2">
            {snapshot.deliveries.map((delivery) => (
              <li
                key={delivery.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cream-300/10 bg-pine-950/30 px-4 py-2.5 text-xs"
              >
                <span className="font-mono text-cream-300/45">
                  {formatDate(delivery.createdAt)}
                </span>
                <span className="text-cream-100/85">{delivery.userEmail}</span>
                <span className="text-cream-200/55">{kindLabel(delivery.kind)}</span>
                <StatusBadge status={delivery.status} />
                {delivery.error && (
                  <span className="w-full truncate text-christmas-red-light/80">
                    {delivery.error}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={resendRow !== null}
        onCancel={() => setResendRow(null)}
        onConfirm={() => {
          const row = resendRow;
          setResendRow(null);
          if (row) {
            void run(`send-${row.id}`, () => adminSendNotificationNow(row.id, true));
          }
        }}
        title="Conferma reinvio"
        message={
          resendRow
            ? `Reinviare «${resendRow.title}» a ${resendRow.recipients} ${resendRow.recipients === 1 ? "destinatario" : "destinatari"}? La notifica verrà inviata di nuovo ai dispositivi attivi.`
            : "Reinviare la notifica selezionata?"
        }
        confirmLabel="Reinvia"
      />
    </section>
  );
}

/** Editor compatto dei testi di una singola notifica giornaliera. */
function DailyConfigEditor({
  config,
  disabled,
  onSave,
  onReset,
}: {
  config: DailyNotificationConfigView;
  disabled: boolean;
  onSave: (values: {
    title: string;
    body: string;
    reminderBody: string;
    isActive: boolean;
  }) => void;
  onReset: () => void;
}) {
  const [title, setTitle] = useState(config.title);
  const [body, setBody] = useState(config.body);
  const [reminderBody, setReminderBody] = useState(config.reminderBody);
  const [isActive, setIsActive] = useState(config.isActive);

  const fieldClass =
    "mt-1 w-full rounded-md border border-cream-300/20 bg-pine-950/60 px-2 py-1.5 text-xs text-cream-100 focus:border-gold focus:outline-none";

  return (
    <form
      className="space-y-2 rounded-lg border border-cream-300/15 bg-pine-900/50 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ title, body, reminderBody, isActive });
      }}
    >
      <p className="text-[11px] text-cream-200/55">
        Giorno {config.dayNumber} ·{" "}
        {config.customized ? "testi personalizzati" : "testi predefiniti"} ·
        invio ore 12:00
      </p>
      <label className="block text-xs text-cream-200/70">
        Titolo
        <input
          className={fieldClass}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          required
        />
      </label>
      <label className="block text-xs text-cream-200/70">
        Testo della notifica
        <textarea
          className={fieldClass}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={2}
          maxLength={500}
          required
        />
      </label>
      <label className="block text-xs text-cream-200/70">
        Testo del promemoria (ore 16:00)
        <textarea
          className={fieldClass}
          value={reminderBody}
          onChange={(event) => setReminderBody(event.target.value)}
          rows={2}
          maxLength={500}
          required
        />
      </label>
      <label className="flex items-center gap-2 text-xs text-cream-200/70">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(event) => setIsActive(event.target.checked)}
          className="accent-gold"
        />
        Attiva le notifiche per questo giorno
      </label>
      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          disabled={disabled}
          className="rounded-md bg-gold/20 px-3 py-1.5 text-xs font-semibold text-gold-light hover:bg-gold/30 disabled:opacity-50"
        >
          Salva
        </button>
        {config.customized && (
          <button
            type="button"
            disabled={disabled}
            onClick={onReset}
            className="rounded-md border border-cream-300/20 px-3 py-1.5 text-xs text-cream-200/70 hover:border-gold/40 disabled:opacity-50"
          >
            Ripristina default
          </button>
        )}
      </div>
    </form>
  );
}
