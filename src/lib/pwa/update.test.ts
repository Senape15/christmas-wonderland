import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canAutoUpdate,
  isNewVersionAvailable,
  markVersionApplied,
  swVersionHash,
} from "./update";

describe("aggiornamento automatico PWA", () => {
  it("applica l'aggiornamento quando l'app è a riposo", () => {
    expect(canAutoUpdate({ isTyping: false, hasModal: false })).toBe(true);
  });

  it("non interrompe un campo in compilazione", () => {
    expect(canAutoUpdate({ isTyping: true, hasModal: false })).toBe(false);
  });

  it("non interrompe un dialogo aperto", () => {
    expect(canAutoUpdate({ isTyping: false, hasModal: true })).toBe(false);
  });
});

describe("rilevamento della versione del Service Worker", () => {
  let source: string;
  let store: Map<string, string>;

  beforeEach(() => {
    source = "const CACHE_VERSION = cw-v4";
    store = new Map();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, text: async () => source }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("l'hash è deterministico e cambia con il contenuto", () => {
    expect(swVersionHash(source)).toBe(swVersionHash(source));
    expect(swVersionHash(source)).not.toBe(swVersionHash(`${source}!`));
  });

  it("alla prima visita crea la baseline senza mostrare il banner", async () => {
    expect(await isNewVersionAvailable()).toBe(false);
    expect(store.get("wonderland:sw-version")).toBe(swVersionHash(source));
  });

  it("segnala un nuovo deploy finché l'aggiornamento non viene applicato", async () => {
    await isNewVersionAvailable();
    source = "const CACHE_VERSION = cw-v5";
    expect(await isNewVersionAvailable()).toBe(true);
    expect(await isNewVersionAvailable()).toBe(true);
  });

  it("dopo l'applicazione il banner non ricompare", async () => {
    await isNewVersionAvailable();
    source = "const CACHE_VERSION = cw-v5";
    expect(await isNewVersionAvailable()).toBe(true);
    await markVersionApplied();
    expect(await isNewVersionAvailable()).toBe(false);
  });
});
