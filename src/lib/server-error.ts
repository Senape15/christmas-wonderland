/**
 * Gestione uniforme delle eccezioni nelle Server Actions.
 *
 * I catch non devono restituire al client il valore grezzo di un errore:
 * può contenere URL con credenziali, chiavi API o dati personali. Qui il
 * dettaglio completo (sanitizzato) va solo nei log del server, mentre al
 * client torna un messaggio leggibile e privo di informazioni sensibili.
 */

const SENSITIVE_PATTERN =
  /sb_secret_[A-Za-z0-9_-]+|sb_publishable_[A-Za-z0-9_-]+|Bearer\s+[A-Za-z0-9._-]+|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

function redact(text: string): string {
  return text.replace(SENSITIVE_PATTERN, "[redatto]").slice(0, 400);
}

function asRecord(error: unknown): Record<string, unknown> | null {
  return typeof error === "object" && error !== null
    ? (error as Record<string, unknown>)
    : null;
}

/**
 * Codici Postgres/PostgREST ricorrenti: al client torna un messaggio breve in
 * italiano, senza dettagli sullo schema o su chi ha generato l'errore.
 * Il testo originale resta disponibile solo nel log qui sotto.
 */
const DB_ERROR_MESSAGES: Record<string, string> = {
  "23502": "Campo obbligatorio mancante: controlla i dati inseriti.",
  "23503": "Riferimento non valido: controlla i valori selezionati.",
  "23505": "Esiste già un elemento con questi valori univoci.",
  "22P02": "Valore non valido per il tipo di campo previsto.",
  "42501": "Non hai il permesso per eseguire questa operazione.",
};

/**
 * `redirect()` di Next lancia un errore con digest `NEXT_REDIRECT`: va
 * ripropagato, altrimenti un catch generico lo trasforma in un messaggio di
 * errore e l'utente non viene mai reindirizzato.
 */
export function rethrowIfRedirect(error: unknown): void {
  const digest = (error as { digest?: unknown } | null)?.digest;
  if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
    throw error;
  }
}

/**
 * Registra l'errore originale sul server e restituisce il messaggio sicuro
 * da mostrare all'utente. Gestisce sia `Error` sia errori "plain object"
 * (per esempio errori Supabase/PostgREST through boundary di runtime).
 */
export function reportServerError(context: string, error: unknown): string {
  const record = asRecord(error);
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof record?.message === "string"
        ? record.message
        : typeof error === "string"
          ? error
          : null;
  const code = record?.code;
  const name =
    error instanceof Error
      ? error.name
      : typeof record?.name === "string"
        ? record.name
        : typeof error;

  console.error(`[${context}] errore originale`, {
    name,
    code: typeof code === "string" || typeof code === "number" ? code : undefined,
    message: rawMessage ? redact(rawMessage) : "valore senza messaggio",
  });

  const friendly =
    typeof code === "string" ? DB_ERROR_MESSAGES[code] : undefined;
  return friendly ?? (rawMessage ? redact(rawMessage) : "Errore sconosciuto");
}
