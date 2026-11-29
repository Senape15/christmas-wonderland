import { describe, expect, it } from "vitest";
import { toInputDateTime, toUtcIso } from "./datetime";

describe("conversione orari admin (Europe/Rome)", () => {
  it("interpreta un orario civile invernale come CET (+01:00)", () => {
    expect(toUtcIso("2026-12-05T09:00")).toBe("2026-12-05T08:00:00.000Z");
  });

  it("interpreta un orario civile estivo come CEST (+02:00)", () => {
    expect(toUtcIso("2026-07-05T09:00")).toBe("2026-07-05T07:00:00.000Z");
  });

  it("gestisce la mezzanotte senza spostare il giorno", () => {
    expect(toUtcIso("2026-12-01T00:00")).toBe("2026-11-30T23:00:00.000Z");
  });

  it("lascia invariato un istante già esplicito", () => {
    expect(toUtcIso("2026-12-01T00:00:00Z")).toBe("2026-12-01T00:00:00.000Z");
    expect(toUtcIso("2026-12-01T01:00:00+01:00")).toBe("2026-12-01T00:00:00.000Z");
  });

  it("rifiuta formati non validi e orari inesistenti per il cambio d'ora", () => {
    expect(toUtcIso("")).toBeNull();
    expect(toUtcIso("non una data")).toBeNull();
    expect(toUtcIso("2026-13-05T09:00")).toBeNull();
    // Il 29 marzo 2026 alle 02:30 in Italia non esiste (salto 02:00 -> 03:00).
    expect(toUtcIso("2026-03-29T02:30")).toBeNull();
  });

  it("sceglie un istante valido per gli orari ambigui", () => {
    // Il 25 ottobre 2026 alle 02:30 esiste due volte: prende il primo.
    expect(toUtcIso("2026-10-25T02:30")).toBe("2026-10-25T00:30:00.000Z");
  });

  it("mostra nel form lo stesso orario civile inserito", () => {
    expect(toInputDateTime("2026-12-05T08:00:00.000Z")).toBe("2026-12-05T09:00");
    expect(toInputDateTime("2026-07-05T07:00:00.000Z")).toBe("2026-07-05T09:00");
    expect(toInputDateTime("2026-11-25T23:34:00+00:00")).toBe("2026-11-26T00:34");
  });

  it("fa un round-trip coerente in inverno e in estate", () => {
    for (const wall of ["2026-01-15T18:30", "2026-06-15T18:30", "2026-12-24T23:59"]) {
      const iso = toUtcIso(wall)!;
      expect(toInputDateTime(iso)).toBe(wall);
    }
  });
});
