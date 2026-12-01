"use client";

import { useState, useTransition } from "react";
import { submitStoryMissionChoiceAction } from "@/lib/experience-actions";
import type { StoryMissionView } from "@/types/experience";

export function StoryMissionCard({
  mission,
  onCompleted,
  onGiftReady,
}: {
  mission: StoryMissionView;
  onCompleted: () => void;
  onGiftReady: () => void;
}) {
  const [selected, setSelected] = useState(mission.selectedChoiceId ?? "");
  const [response, setResponse] = useState(mission.response);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Il problema si legge prima: le opzioni compaiono solo dopo «Aiuta…».
  const [showChoices, setShowChoices] = useState(false);
  // Dopo la scelta si torna dall'abitante, che invita ad aprire il regalo.
  const [returnedToCitizen, setReturnedToCitizen] = useState(false);

  const [rawName, ...roleParts] = mission.citizen.split(",");
  const name = rawName.trim();
  const role = roleParts.join(",").trim();
  const citizenName = name === "Tutti gli abitanti" ? "Gli abitanti" : name;
  const isGroup = citizenName === "Gli abitanti";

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

  function returnToCitizen() {
    setReturnedToCitizen(true);
    onGiftReady();
  }

  return (
    <section className="space-y-3 rounded-xl border border-gold/30 bg-pine-950/60 p-4" aria-labelledby="story-mission-title">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-light">
          La missione del villaggio · Giorno {mission.dayNumber}
        </p>
        <h3 id="story-mission-title" className="mt-1 text-base font-bold text-cream-50">
          {mission.title}
        </h3>
        <p className="mt-0.5 text-xs text-cream-200/70">
          {citizenName}{role && !isGroup ? ` · ${role}` : ""}
        </p>
      </div>

      {/* Schermata del problema: chi parla, cosa è successo, cosa serve. */}
      <div className="rounded-xl border border-gold/40 bg-pine-900/70 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-gold-light">
          Il problema di {citizenName}
        </p>
        <p className="mt-2 text-sm italic leading-relaxed text-cream-100/90">
          {mission.dialogue}
        </p>
        <p className="mt-3 border-t border-cream-300/15 pt-3 text-sm font-medium leading-relaxed text-cream-50">
          {mission.problem}
        </p>
      </div>

      {response ? (
        <div role="status" className="space-y-3 rounded-lg border border-gold/40 bg-gold/10 p-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gold-light">
              La risposta di {citizenName}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-cream-100">{response}</p>
            <p className="mt-2 text-xs text-gold-light">Missione completata</p>
          </div>
          {returnedToCitizen ? (
            <p className="rounded-lg border border-cream-300/20 bg-pine-900/60 p-3 text-sm italic leading-relaxed text-cream-100">
              «{citizenName}: {isGroup ? "Grazie a tutti! " : ""}Ottimo lavoro!
              Ora apri il pacco.»
            </p>
          ) : (
            <button
              type="button"
              onClick={returnToCitizen}
              className="inline-flex min-h-11 items-center rounded-full border border-gold/60 bg-gold/15 px-4 py-2 text-sm font-semibold text-gold-light transition-colors hover:bg-gold/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              Torna da {citizenName}
            </button>
          )}
        </div>
      ) : showChoices ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-cream-200/65">
            Come vuoi aiutare {citizenName}?
          </p>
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
      ) : (
        <button
          type="button"
          onClick={() => setShowChoices(true)}
          className="inline-flex min-h-11 items-center rounded-full border border-gold/60 bg-gold/15 px-5 py-2 text-sm font-semibold text-gold-light transition-colors hover:bg-gold/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          Aiuta {citizenName}
        </button>
      )}
    </section>
  );
}
