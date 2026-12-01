"use client";

import { useState, useTransition } from "react";
import { submitStoryMissionChoiceAction } from "@/lib/experience-actions";
import type { StoryMissionView } from "@/types/experience";

export function StoryMissionCard({
  mission,
  onCompleted,
}: {
  mission: StoryMissionView;
  onCompleted: () => void;
}) {
  const [selected, setSelected] = useState(mission.selectedChoiceId ?? "");
  const [response, setResponse] = useState(mission.response);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function choose(choiceId: string) {
    if (pending || mission.completed) return;
    setSelected(choiceId);
    setError(null);
    startTransition(async () => {
      const result = await submitStoryMissionChoiceAction(mission.dayNumber, choiceId);
      if (!result.ok) {
        setError(result.error ?? "Non è stato possibile registrare la scelta.");
        return;
      }
      setResponse(result.response);
      onCompleted();
    });
  }

  return (
    <section className="space-y-3 rounded-xl border border-gold/30 bg-pine-950/60 p-4" aria-labelledby="story-mission-title">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-light">La missione del villaggio</p>
        <h3 id="story-mission-title" className="mt-1 text-base font-bold text-cream-50">{mission.title}</h3>
      </div>
      <p className="text-sm leading-relaxed text-cream-100/90">{mission.dialogue}</p>
      <div className="rounded-lg border border-cream-300/15 bg-pine-800/50 p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-cream-200/65">Il problema da risolvere</p>
        <p className="mt-1 text-sm text-cream-100">{mission.problem}</p>
      </div>
      {response ? (
        <div role="status" className="rounded-lg border border-gold/40 bg-gold/10 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-gold-light">La risposta dell&apos;abitante</p>
          <p className="mt-1 text-sm leading-relaxed text-cream-100">{response}</p>
          <p className="mt-2 text-xs text-gold-light">Missione completata</p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-cream-200/65">Come vuoi aiutare?</p>
          {mission.choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              disabled={pending}
              onClick={() => choose(choice.id)}
              className={`w-full rounded-lg border px-3 py-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-60 ${selected === choice.id ? "border-gold bg-gold/10 text-cream-50" : "border-cream-300/20 bg-pine-900/50 text-cream-100 hover:border-gold/50"}`}
            >
              {choice.label}
            </button>
          ))}
          {pending && <p role="status" className="text-xs text-cream-300">Registro la tua scelta…</p>}
          {error && <p role="alert" className="text-sm text-christmas-red-light">{error}</p>}
        </div>
      )}
    </section>
  );
}
