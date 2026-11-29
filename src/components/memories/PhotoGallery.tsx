"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteUserPhoto, uploadUserPhoto } from "@/lib/user-photos-actions";
import type { UserPhotosData } from "@/types/memories";

export function PhotoGallery({ data }: { data: UserPhotosData }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const run = (action: () => Promise<{ ok: boolean; error: string | null }>, success: string) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await action();
      setFeedback({
        tone: result.ok ? "success" : "error",
        text: result.ok ? success : (result.error ?? "Operazione non riuscita."),
      });
      if (result.ok) router.refresh();
    });
  };

  return (
    <section className="space-y-4" aria-labelledby="foto-titolo">
      <div className="rounded-2xl border border-cream-300/15 bg-pine-950/40 p-5">
        <h3 id="foto-titolo" className="font-display text-lg font-semibold text-gold-light">
          Le tue foto
        </h3>
        <p className="mt-1 text-sm text-cream-200/70">
          Aggiungi una foto ai giorni già sbloccati. I file restano privati e
          sono visibili solo a te.
        </p>

        {data.unlockedDays.length === 0 ? (
          <p className="mt-4 rounded-xl border border-cream-300/10 bg-pine-900/30 px-4 py-3 text-sm text-cream-200/60">
            Non ci sono ancora giorni sbloccati: torna qui dall’1 dicembre.
          </p>
        ) : (
          <form
            className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              run(() => uploadUserPhoto(formData), "Foto caricata.");
              event.currentTarget.reset();
            }}
          >
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-cream-200/80">
                Giorno
              </span>
              <select
                name="day_number"
                defaultValue={String(data.unlockedDays[data.unlockedDays.length - 1])}
                className="w-full rounded-lg border border-cream-300/20 bg-pine-950/70 px-3 py-2 text-sm text-cream-50"
              >
                {data.unlockedDays.map((day) => (
                  <option key={day} value={day}>
                    Giorno {day}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-cream-200/80">
                Immagine (JPEG, PNG, WebP o GIF · max 5 MB)
              </span>
              <input
                type="file"
                name="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                required
                className="block w-full text-xs text-cream-200/70 file:mr-2 file:rounded-md file:border-0 file:bg-gold/20 file:px-3 file:py-1.5 file:text-gold-light"
              />
            </label>
            <button
              type="submit"
              disabled={pending}
              className="rounded-full bg-gold px-5 py-2 text-sm font-semibold text-pine-950 hover:bg-gold-light disabled:opacity-50"
            >
              {pending ? "Caricamento…" : "Carica foto"}
            </button>
          </form>
        )}
      </div>

      {feedback && (
        <p
          role="status"
          className={
            feedback.tone === "success"
              ? "rounded-xl border border-pine-300/40 bg-pine-700/20 px-4 py-3 text-sm text-cream-100"
              : "rounded-xl border border-christmas-red/40 bg-christmas-red/10 px-4 py-3 text-sm text-cream-100"
          }
        >
          {feedback.text}
        </p>
      )}

      {data.photos.length === 0 ? (
        <p className="rounded-xl border border-cream-300/10 bg-pine-950/30 px-4 py-3 text-sm text-cream-200/60">
          Nessuna foto caricata.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.photos.map((photo) => (
            <li
              key={photo.id}
              className="overflow-hidden rounded-2xl border border-cream-300/15 bg-pine-950/40"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- URL firmate di Supabase, non ottimizzabili da next/image. */}
              <img
                src={photo.url}
                alt={`Foto del giorno ${photo.dayNumber}`}
                className="h-40 w-full object-cover"
              />
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-cream-100">
                    Giorno {photo.dayNumber}
                  </p>
                  <p className="truncate text-[11px] text-cream-200/55">
                    {photo.createdAtLabel}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(() => deleteUserPhoto(photo.id), "Foto eliminata.")
                  }
                  className="shrink-0 rounded-full px-2 py-1 text-xs text-christmas-red-light hover:bg-christmas-red/10 disabled:opacity-50"
                >
                  Elimina
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
