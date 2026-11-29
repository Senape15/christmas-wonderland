"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { registerServiceWorker } from "@/lib/pwa/client";
import { canAutoUpdate } from "@/lib/pwa/update";

type UpdateStatus = "idle" | "available" | "updating";

function isIdle(busy: boolean): boolean {
  const active = document.activeElement;
  const isTyping =
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement ||
    (active instanceof HTMLElement && active.isContentEditable);
  const hasModal = Boolean(
    document.querySelector('[aria-modal="true"], [role="dialog"][aria-modal="true"]')
  );
  // Una Server Action in corso (password, quiz, scatola finale, logout) non
  // deve essere interrotta da un reload automatico.
  const hasPendingAction =
    busy || Boolean(document.querySelector('[aria-busy="true"]'));
  return canAutoUpdate({ isTyping, hasModal }) && !hasPendingAction;
}

/**
 * Rileva una nuova versione della PWA all'apertura e quando l'app torna
 * visibile. Se l'utente non sta scrivendo e non ha dialoghi aperti applica
 * l'aggiornamento da solo; altrimenti mostra il pulsante «Aggiorna app».
 * Dopo l'attivazione del nuovo worker la pagina si ricarica automaticamente.
 */
export function AppUpdateBanner() {
  const [status, setStatus] = useState<UpdateStatus>("idle");
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const appliedRef = useRef(false);
  const hadControllerRef = useRef(false);
  const busyRef = useRef(false);

  const applyUpdate = useCallback((registration: ServiceWorkerRegistration) => {
    if (appliedRef.current) return;
    appliedRef.current = true;
    setStatus("updating");

    const waiting = registration.waiting;
    if (waiting) {
      waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      // Il Service Worker ha già `skipWaiting()`: è sufficiente ricaricare.
      window.location.reload();
      return;
    }
    // Fallback se il browser non emette `controllerchange`.
    window.setTimeout(() => window.location.reload(), 2000);
  }, []);

  // I componenti che avviano Server Actions segnalano qui quando sono occupati.
  useEffect(() => {
    const onBusy = (event: Event) => {
      const detail = (event as CustomEvent<{ busy?: unknown }>).detail;
      busyRef.current = Boolean(detail?.busy);
    };
    document.addEventListener("wonderland:busy", onBusy);
    return () => document.removeEventListener("wonderland:busy", onBusy);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const onControllerChange = () => {
      if (!hadControllerRef.current) return; // prima attivazione: non ricaricare
      if (appliedRef.current) {
        window.location.reload();
        return;
      }
      if (isIdle(busyRef.current)) {
        appliedRef.current = true;
        setStatus("updating");
        window.location.reload();
      } else {
        setStatus("available");
      }
    };

    const setup = async () => {
      const registration = await registerServiceWorker();
      if (!registration || cancelled) return;
      registrationRef.current = registration;
      hadControllerRef.current = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

      if (registration.waiting) {
        if (isIdle(busyRef.current)) applyUpdate(registration);
        else setStatus("available");
      }

      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (
            installing.state === "installed" &&
            navigator.serviceWorker.controller &&
            !appliedRef.current
          ) {
            // Aggiornamento trovato mentre l'app è aperta: lascia il controllo
            // all'utente per non interrompere il suo lavoro.
            setStatus("available");
          }
        });
      });

      void registration.update().catch(() => null);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void registrationRef.current?.update().catch(() => null);
      }
    };

    void setup();
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [applyUpdate]);

  if (status === "idle") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[100] mx-auto flex max-w-md items-center justify-between gap-3 rounded-b-2xl border border-gold/40 bg-pine-950/95 px-4 py-3 text-sm text-cream-100 shadow-lg backdrop-blur"
    >
      <span>
        {status === "available"
          ? "È disponibile una nuova versione di Christmas Wonderland."
          : "Aggiornamento in corso…"}
      </span>
      {status === "available" && (
        <button
          type="button"
          onClick={() => {
            const registration = registrationRef.current;
            if (registration) applyUpdate(registration);
          }}
          className="shrink-0 rounded-full bg-gold px-4 py-1.5 text-xs font-semibold text-pine-950 hover:bg-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          Aggiorna app
        </button>
      )}
    </div>
  );
}
