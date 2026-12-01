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
  let activeVersion: string | null;

  beforeEach(() => {
    source = "const CACHE_VERSION = cw-v4";
    store = new Map();
    activeVersion = "cw-v4";
    const listeners = new Set<(event: MessageEvent) => void>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
      },
      setTimeout: () => 1,
      clearTimeout: () => undefined,
    });
    vi.stubGlobal("navigator", {
      serviceWorker: {
        get controller() {
          if (!activeVersion) return null;
          return {
            postMessage: () => {
              for (const listener of listeners) {
                listener({
                  data: { type: "SW_VERSION", version: activeVersion },
                } as MessageEvent);
              }
            },
          };
        },
        addEventListener: (_type: string, listener: (e: MessageEvent) => void) =>
          void listeners.add(listener),
        removeEventListener: (
          _type: string,
          listener: (e: MessageEvent) => void
        ) => void listeners.delete(listener),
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

  it("mostra il banner se il worker attivo è ancora quello vecchio", async () => {
    activeVersion = "cw-v3";
    store.set("wonderland:sw-version", "cw-v4");
    expect(await isNewVersionAvailable()).toBe(true);
  });
});
