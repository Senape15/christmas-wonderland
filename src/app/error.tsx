"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Fallback di errore del segmento root. `retry` è la API stabile di Next 16;
 * `reset` resta come compatibilità per le versioni precedenti.
 */
export default function Error({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("Errore durante il caricamento della pagina:", error);
  }, [error]);

  const retryPage = retry ?? reset ?? (() => window.location.reload());

  return (
    <main className="flex min-h-screen items-center justify-center bg-pine-950 px-6 py-16">
      <div className="w-full max-w-lg rounded-[28px] border border-cream-300/15 bg-pine-900/60 p-8 text-center shadow-[var(--shadow-card)]">
        <p className="text-4xl" aria-hidden="true">🎄</p>
        <h1 className="mt-4 font-display text-2xl font-bold text-gold-light">
          Qualcosa è andato storto
        </h1>
        <p
          role="alert"
          className="mt-3 text-sm leading-relaxed text-cream-200/75"
        >
          Non siamo riusciti a caricare questa pagina. Riprova oppure torna alla
          home.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={retryPage}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-gold px-5 py-2.5 text-sm font-bold text-pine-950 transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
          >
            Riprova
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-cream-300/25 px-5 py-2.5 text-sm font-semibold text-cream-100 transition-colors hover:border-gold hover:text-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            Torna alla home
          </Link>
        </div>
      </div>
    </main>
  );
}
