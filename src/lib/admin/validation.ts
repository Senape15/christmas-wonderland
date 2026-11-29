import { z } from "zod";
import { isSafeInternalUrl } from "@/lib/push/rules";
import type { FieldDef, ResourceDef } from "./resources";

/**
 * Genera lo schema Zod di una risorsa partendo dalla definizione dei campi.
 * Usato lato server: i campi non dichiarati vengono rifiutati (`.strict()`),
 * quindi un client non può scrivere colonne non autorizzate.
 *
 * I messaggi di errore sono italiani e non contengono mai il nome tecnico
 * della colonna: in actions.ts ogni issue viene intestata con `field.label`.
 */

/** Messaggi italiani per i tipi di campo usati nei form admin. */
const MESSAGES = {
  required: "Campo obbligatorio",
  text: "Inserisci un testo valido",
  number: "Inserisci un numero valido",
  integer: "Inserisci un numero intero",
  boolean: "Seleziona un valore valido (sì o no)",
  date: "Inserisci una data valida",
  json: "Inserisci un valore JSON valido",
  uuid: "Identificativo non valido",
  select: "Seleziona una delle opzioni disponibili",
  min: (value: number) => `Il valore deve essere almeno ${value}`,
  max: (value: number) => `Il valore non può superare ${value}`,
};

function schemaForField(field: FieldDef): z.ZodTypeAny {
  let schema: z.ZodTypeAny;

  switch (field.type) {
    case "number": {
      let base = z.coerce.number({ error: MESSAGES.number }).finite();
      if (typeof field.min === "number") base = base.min(field.min, MESSAGES.min(field.min));
      if (typeof field.max === "number") base = base.max(field.max, MESSAGES.max(field.max));
      schema =
        field.name === "day_number"
          ? base
              .int(MESSAGES.integer)
              .min(1, MESSAGES.min(1))
              .max(24, MESSAGES.max(24))
          : base;
      break;
    }
    case "boolean":
      schema = z.boolean({ error: MESSAGES.boolean });
      break;
    case "json":
      schema = z.union(
        [
          z.string(),
          z.record(z.string(), z.unknown()),
          z.array(z.unknown()),
          z.null(),
        ],
        { error: MESSAGES.json }
      );
      break;
    case "date":
    case "datetime":
      // Le colonne NOT NULL (es. advent_days.unlock_date) non accettano null:
      // un campo obbligatorio vuoto deve fallire qui, con un messaggio chiaro.
      schema = field.required
        ? z.string({ error: MESSAGES.required }).min(1, MESSAGES.required)
        : z.union([z.string(), z.null()], { error: MESSAGES.date });
      break;
    case "select":
      if (field.name === "day_number") {
        schema = z
          .coerce.number({ error: MESSAGES.number })
          .int(MESSAGES.integer)
          .min(1, MESSAGES.min(1))
          .max(24, MESSAGES.max(24));
      } else if (field.options) {
        const values = field.options.map((option) => option.value);
        schema = z.string({ error: MESSAGES.select }).refine(
          (value) => values.includes(value),
          { message: MESSAGES.select }
        );
      } else {
        schema = z.string({ error: MESSAGES.select });
      }
      break;
    case "textarea":
    case "text":
    default:
      schema = field.required
        ? z.string({ error: MESSAGES.required }).min(1, MESSAGES.required)
        : z.string({ error: MESSAGES.text });
      break;
  }

  if (field.uuid) {
    // I riferimenti sono sempre UUID canonici: lo schema del campo viene
    // sostituito, come nella versione originale, senza cambiare i vincoli.
    schema = z.string({ error: MESSAGES.uuid }).uuid(MESSAGES.uuid);
  }

  // Il campo `url` delle notifiche programmate finisce nel payload push e
  // viene usato dal Service Worker per la navigazione: solo percorsi interni.
  if (field.name === "url") {
    schema = z.string({ error: MESSAGES.text }).refine(isSafeInternalUrl, {
      message: "Usa un percorso interno che inizi con / (es. /dashboard).",
    });
  }

  return field.required ? schema : schema.optional().nullable();
}

export function schemaForResource(resource: ResourceDef) {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const field of resource.fields) {
    if (field.readonly) continue;
    shape[field.name] = schemaForField(field);
  }

  return z.object(shape).strict();
}

export function validateAdminValues(resource: ResourceDef, values: unknown) {
  return schemaForResource(resource).safeParse(values);
}

/** Rimuove chiavi non presenti nella risorsa (difesa aggiuntiva). */
export function pickAllowedValues(
  resource: ResourceDef,
  values: Record<string, unknown>
): Record<string, unknown> {
  const allowed = new Set(
    resource.fields.filter((field) => !field.readonly).map((field) => field.name)
  );

  return Object.fromEntries(
    Object.entries(values).filter(([key]) => allowed.has(key))
  );
}
