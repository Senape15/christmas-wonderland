"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { registerServiceWorker } from "@/lib/pwa/client";
import { isNewVersionAvailable, markVersionApplied } from "@/lib/pwa/update";

/**
 * Mostra «Aggiorna app» quando il `sw.js` servito dal sito è diverso da quello
 * dell'ultima versione applicata. Il pulsante resta finché non viene premuto:
 * nessun reload automatico a sorpresa mentre l'utente sta usando l'app.
 */
export function AppUpdateBanner() {
  const [available, setAvailable] = useState(false);
  const [applying, setApplying] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    let active = true;

    const check = async () => {
      const registration = await registerServiceWorker();
      if (!active) return;
      registrationRef.current = registration;
      setAvailable(await isNewVersionAvailable());
    };

    void check();
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const applyUpdate = useCallback(async () => {
    setApplying(true);
    await markVersionApplied();
    const registration = registrationRef.current;
    if (registration?.waiting) {
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
      window.setTimeout(() => window.location.reload(), 300);
      return;
    }
    void registration?.update().catch(() => null);
    window.location.reload();
  }, []);

  if (!available) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[100] mx-auto flex max-w-md items-center justify-between gap-3 rounded-b-2xl border border-gold/40 bg-pine-950/95 px-4 py-3 text-sm text-cream-100 shadow-lg backdrop-blur"
    >
      <span>
        {applying
          ? "Aggiornamento in corso…"
          : "È disponibile una nuova versione di Christmas Wonderland."}
      </span>
      <button
        type="button"
        disabled={applying}
        onClick={() => void applyUpdate()}
        className="shrink-0 rounded-full bg-gold px-4 py-1.5 text-xs font-semibold text-pine-950 hover:bg-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-60"
      >
        Aggiorna app
      </button>
    </div>
  );
}
