"use client";

import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-pine-950 px-6 py-16">
      <div className="w-full max-w-lg rounded-[28px] border border-cream-300/15 bg-pine-900/60 p-8 text-center shadow-[var(--shadow-card)]">
        <p className="text-4xl" aria-hidden="true">🎄</p>
        <h1 className="mt-4 font-display text-2xl font-bold text-gold-light">
          Pagina non trovata
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-cream-200/75">
          La pagina che cerchi non esiste oppure non è più disponibile.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-gold px-5 py-2.5 text-sm font-bold text-pine-950 transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
        >
          Torna alla home
        </Link>
      </div>
    </main>
  );
}
