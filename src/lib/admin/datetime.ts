import { APP_TIMEZONE } from "@/lib/utils";

/**
 * Conversione degli orari amministrativi.
 *
 * I campi `datetime-local` del browser e le colonne `timestamptz` di Postgres
 * usano due convenzioni diverse: il primo è un orario "civile" senza fuso, la
 * seconda è un istante UTC. L'app lavora in `Europe/Rome`, quindi l'orario
 * inserito dall'admin va interpretato in quella zona e salvato come istante
 * UTC; al momento di ricaricare il form va riconvertito in orario civile.
 *
 * Nessuna dipendenza di rete o di store: le funzioni sono pure e testabili.
 */

const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
const HAS_TIMEZONE = /(?:Z|[+-]\d{2}:\d{2})$/i;

const formatter = (timeZone: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

/** Parti civili di un istante nella zona richiesta, più il loro valore UTC. */
function parts(date: Date, timeZone: string): { wall: string; utc: number } {
  const values = formatter(timeZone)
    .formatToParts(date)
    .reduce<Record<string, string>>((acc, part) => {
      acc[part.type] = part.value;
      return acc;
    }, {});

  const year = values.year ?? "0000";
  const month = values.month ?? "00";
  const day = values.day ?? "00";
  const hour = values.hour ?? "00";
  const minute = values.minute ?? "00";
  const second = values.second ?? "00";

  return {
    wall: `${year}-${month}-${day}T${hour}:${minute}:${second}`,
    utc: Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second)
    ),
  };
}

/** Offset della zona rispetto a UTC in un determinato istante. */
function offsetMs(date: Date, timeZone: string): number {
  return parts(date, timeZone).utc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * Istante UTC da inserire in una colonna `timestamptz`.
 *
 * - una stringa già con fuso (`Z` o `+HH:mm`) viene solo normalizzata;
 * - una stringa senza fuso è un orario civile `Europe/Rome` e viene convertita;
 * - `null` significa valore non valido (formato sbagliato od orario
 *   inesistente per il cambio ora legale).
 */
export function toUtcIso(value: string, timeZone: string = APP_TIMEZONE): string | null {
  const input = value.trim();
  if (!input) return null;

  if (HAS_TIMEZONE.test(input)) {
    const dated = new Date(input);
    return Number.isNaN(dated.getTime()) ? null : dated.toISOString();
  }

  const match = LOCAL_DATE_TIME.exec(input);
  if (!match) return null;

  const [, year, month, day, hour, minute, second = "00"] = match;
  const wallUtc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second)
  );
  const probe = new Date(wallUtc);
  if (
    probe.getUTCFullYear() !== Number(year) ||
    probe.getUTCMonth() !== Number(month) - 1 ||
    probe.getUTCDate() !== Number(day)
  ) {
    return null;
  }
  const expected = `${year}-${month}-${day}T${hour}:${minute}:${second}`;

  // In prossimità di un cambio d'ora la zona ha due offset diversi: prova
  // entrambi e accetta solo un istante che, riconvertito, dia lo stesso orario
  // civile. Così gli orari ambigui scelgono il primo istante e quelli
  // inesistenti (gap) vengono rifiutati invece di essere spostati a caso.
  const dayMs = 24 * 60 * 60 * 1000;
  const offsets = new Set(
    [wallUtc - dayMs, wallUtc, wallUtc + dayMs].map((candidate) =>
      offsetMs(new Date(candidate), timeZone)
    )
  );
  const candidates = [...offsets]
    .map((offset) => wallUtc - offset)
    .sort((a, b) => a - b);

  for (const instant of candidates) {
    if (parts(new Date(instant), timeZone).wall === expected) {
      return new Date(instant).toISOString();
    }
  }
  return null;
}

/**
 * Valore per `<input type="datetime-local">`: orario civile `YYYY-MM-DDTHH:mm`
 * nella zona dell'app, senza fuso (il browser non accetta offset).
 */
export function toInputDateTime(value: string, timeZone: string = APP_TIMEZONE): string {
  if (!HAS_TIMEZONE.test(value.trim())) {
    const match = LOCAL_DATE_TIME.exec(value.trim());
    return match
      ? `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}`
      : value;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return parts(date, timeZone).wall.slice(0, 16);
}
