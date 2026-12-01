/**
 * Regole per l'aggiornamento della PWA.
 *
 * Il rilevamento non si basa su `updatefound`/`statechange`: il Service Worker
 * chiama `skipWaiting()` in fase di installazione e può attivarsi prima che il
 * browser consegni quegli eventi. Confrontiamo invece l'hash del contenuto di
 * `/sw.js`, che cambia a ogni deploy che modifica il worker.
 */

const VERSION_KEY = "wonderland:sw-version";

export function canAutoUpdate(input: {
  isTyping: boolean;
  hasModal: boolean;
}): boolean {
  return !input.isTyping && !input.hasModal;
}

/** Hash non crittografico e deterministico del sorgente del Service Worker. */
export function swVersionHash(source: string): string {
  let hash = 5381;
  for (let index = 0; index < source.length; index += 1) {
    hash = (hash * 33) ^ source.charCodeAt(index);
    hash >>>= 0;
  }
  return hash.toString(36);
}

/**
 * `true` se il `sw.js` servito ora è diverso da quello visto l'ultima volta.
 * La versione viene salvata solo quando l'utente applica l'aggiornamento, così
 * il banner resta visibile finché non lo si usa.
 */
export async function isNewVersionAvailable(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const response = await fetch(`/sw.js?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return false;
    const hash = swVersionHash(await response.text());
    const stored = window.localStorage.getItem(VERSION_KEY);
    if (stored === null) {
      // Prima visita con questo rilevamento: non c'è ancora un aggiornamento
      // da segnalare, ma serve una baseline per i deploy successivi.
      window.localStorage.setItem(VERSION_KEY, hash);
      return false;
    }
    return stored !== hash;
  } catch {
    return false;
  }
}

/** Segna la versione corrente come applicata, dopo il reload. */
export async function markVersionApplied(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const response = await fetch(`/sw.js?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;
    window.localStorage.setItem(VERSION_KEY, swVersionHash(await response.text()));
  } catch {
    // Se la lettura fallisce, il banner ricomparirà al prossimo avvio.
  }
}
