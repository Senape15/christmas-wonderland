"use client";

import { useEffect } from "react";
import { triggerNotificationCycleAction } from "@/lib/push/cycle-actions";

const LAST_RUN_KEY = "wonderland:push-cycle-at";
const MIN_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Chiede al server di eseguire un ciclo quando l'app viene aperta e quando
 * torna visibile. Il ciclo vero (web-push e scritture) resta lato server;
 * qui c'è solo un trigger con throttling locale per non sovraccaricare il DB.
 */
export function PushCycleTrigger() {
  useEffect(() => {
    const run = async () => {
      const now = Date.now();
      const last = Number(window.localStorage.getItem(LAST_RUN_KEY) ?? 0);
      if (Number.isFinite(last) && now - last < MIN_INTERVAL_MS) return;
      window.localStorage.setItem(LAST_RUN_KEY, String(now));
      try {
        await triggerNotificationCycleAction();
      } catch {
        // Offline o sessione scaduta: il prossimo ciclo riproverà.
      }
    };

    void run();
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  return null;
}
