"use client";

export default function AdminLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Caricamento del pannello amministrativo"
      className="space-y-8"
    >
      <span className="sr-only">Caricamento dei dati amministrativi…</span>
      <div className="space-y-3">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-cream-300/15" />
        <div className="h-4 w-full max-w-md animate-pulse rounded bg-cream-300/10" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-2xl border border-cream-300/10 bg-cream-50/[0.04]"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-cream-300/10 bg-cream-50/[0.03]" />
    </div>
  );
}
