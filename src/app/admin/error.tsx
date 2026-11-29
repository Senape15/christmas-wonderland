"use client";

import { useEffect } from "react";

export default function AdminError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Errore nel pannello amministrativo:", error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto max-w-xl space-y-4 rounded-2xl border border-christmas-red/40 bg-christmas-red/10 p-6 text-center"
    >
      <h2 className="font-display text-2xl font-semibold text-cream-50">
        Si è verificato un errore
      </h2>
      <p className="text-sm leading-relaxed text-cream-100/80">
        Non è stato possibile caricare i dati del pannello amministrativo.
        Controlla la connessione e riprova.
      </p>
      <button
        type="button"
        onClick={retry}
        className="min-h-11 rounded-lg bg-gold px-5 py-2 text-sm font-semibold text-pine-950 hover:bg-gold-light"
      >
        Riprova
      </button>
    </div>
  );
}
