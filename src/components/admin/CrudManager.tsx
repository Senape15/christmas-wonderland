"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  defaultFormValues,
  emptyFieldValue,
  getResource,
  type FieldDef,
  type ResourceDef,
} from "@/lib/admin/resources";
import { adminDelete, adminSave, uploadAdminImage } from "@/lib/admin/actions";
import { toInputDateTime } from "@/lib/admin/datetime";
import type { AdminRow, LookupOption } from "@/lib/services/admin";
import { ConfirmDialog, EmptyState, Modal, Toast } from "./ui";

/**
 * Deve restare allineato a PROTECTED_FROM_DELETE in src/lib/admin/actions.ts.
 * quel file è di competenza server e non può essere modificato da qui.
 */
const PROTECTED_FROM_DELETE = new Set(["users", "advent_days", "village_locations"]);
const IMAGE_UPLOAD_HINT = "Max 5 MB, JPEG/PNG/WebP/GIF/SVG.";
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/svg+xml";

interface CrudManagerProps {
  resourceKey: string;
  rows: AdminRow[];
  lookups: Record<string, LookupOption[]>;
  createLabel?: string;
  /** Abilita i campi della migrazione 006 (rilevata lato server). */
  phase6Ready?: boolean;
  /** Abilita i campi della migrazione 007 (Web Push). */
  phase7Ready?: boolean;
}

function toInputValue(field: FieldDef, value: unknown): unknown {
  if (value === null || value === undefined) return "";
  if (field.type === "json") {
    return typeof value === "string" ? value : JSON.stringify(value, null, 2);
  }
  if (field.type === "datetime" && typeof value === "string") {
    // Postgres restituisce UTC: il form deve mostrare l'orario civile Rome.
    return toInputDateTime(value);
  }
  if (field.type === "date" && typeof value === "string") {
    return value.slice(0, 10);
  }
  return value;
}

function toStoredValue(field: FieldDef, value: unknown): unknown {
  if (value === "" || value === null || value === undefined) {
    // Le colonne NOT NULL non accettano un NULL esplicito: il vuoto assume
    // il valore dichiarato dal campo ("" per i testi, {} / [] per i JSON).
    return emptyFieldValue(field);
  }
  if (field.type === "number") return Number(value);
  if (field.type === "json") {
    if (typeof value !== "string") return value;
    if (value.trim() === "") return emptyFieldValue(field);
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

function formatCell(
  field: FieldDef | undefined,
  value: unknown,
  lookups: Record<string, LookupOption[]>
): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sì" : "No";
  if (field?.lookup && lookups[field.lookup]) {
    const match = lookups[field.lookup].find((option) => option.value === String(value));
    if (match) return match.label;
  }
  if (field?.options) {
    const match = field.options.find((option) => option.value === String(value));
    if (match) return match.label;
  }
  if (field?.type === "datetime" && typeof value === "string") {
    return toInputDateTime(value).replace("T", " ");
  }
  if (typeof value === "string" && value.length > 70) return `${value.slice(0, 70)}…`;
  return String(value);
}

export function CrudManager({
  resourceKey,
  rows,
  lookups,
  createLabel = "Nuovo elemento",
  phase6Ready = false,
  phase7Ready = false,
}: CrudManagerProps) {
  const router = useRouter();
  const resource = getResource(resourceKey, {
    phase6: phase6Ready,
    phase7: phase7Ready,
  }) as ResourceDef;
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<AdminRow | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const [sort, setSort] = useState<{ field: string; direction: "asc" | "desc" } | null>(null);

  const editableFields = resource.fields.filter((field) => !field.readonly);
  const imageField = resource.fields.find(
    (field) => field.name === "image_url" || field.name === "photo_url" || field.name === "storage_path"
  );
  const canDelete = !PROTECTED_FROM_DELETE.has(resourceKey);

  const term = search.trim().toLowerCase();
  const filteredRows = term
    ? rows.filter((row) =>
        resource.listFields.some((name) => String(row[name] ?? "").toLowerCase().includes(term))
      )
    : rows;

  // Ordinamento locale: non modifica i dati salvati, solo la vista tabellare.
  const visibleRows = [...filteredRows];
  if (sort) {
    const sortedField = resource.fields.find((field) => field.name === sort.field);
    const direction = sort.direction === "asc" ? 1 : -1;
    visibleRows.sort((left, right) => {
      const a = formatCell(sortedField, left[sort.field], lookups);
      const b = formatCell(sortedField, right[sort.field], lookups);
      return a.localeCompare(b, "it", { numeric: true, sensitivity: "base" }) * direction;
    });
  }

  const deletingRow = rows.find((row) => String(row.id) === deletingId);
  const deletingTitle = deletingRow ? rowTitle(deletingRow) : null;
  const deleteMessage = deletingTitle
    ? `Eliminare «${deletingTitle}»? Questa operazione è irreversibile.`
    : "Eliminare l'elemento selezionato? Questa operazione è irreversibile.";

  function fieldLabel(name: string): string {
    return resource.fields.find((field) => field.name === name)?.label ?? name;
  }

  function rowTitle(row: AdminRow): string {
    const title = formatCell(
      resource.fields.find((field) => field.name === resource.titleField),
      row[resource.titleField],
      lookups
    );
    return title === "—" ? "elemento senza titolo" : title;
  }

  function toggleSort(name: string) {
    setSort((current) =>
      current?.field === name
        ? { field: name, direction: current.direction === "asc" ? "desc" : "asc" }
        : { field: name, direction: "asc" }
    );
  }

  function openCreate() {
    setValues(defaultFormValues(resource));
    setIsNew(true);
    setEditing({});
  }

  function openEdit(row: AdminRow) {
    const initial: Record<string, unknown> = {};
    for (const field of editableFields) {
      initial[field.name] = toInputValue(field, row[field.name]);
    }
    setValues(initial);
    setIsNew(false);
    setEditing(row);
  }

  function closeEditor() {
    setEditing(null);
    setValues({});
  }

  function setValue(name: string, value: unknown) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const payload: Record<string, unknown> = {};
    for (const field of editableFields) {
      payload[field.name] = toStoredValue(field, values[field.name]);
    }

    startTransition(async () => {
      try {
        const result = await adminSave(resourceKey, isNew ? null : (editing?.id as string), payload);
        if (result.ok) {
          setToast({ message: "Modifiche salvate correttamente.", tone: "success" });
          closeEditor();
          router.refresh();
        } else {
          setToast({ message: result.error ?? "Errore durante il salvataggio.", tone: "error" });
        }
      } catch {
        setToast({
          message: "Salvataggio non riuscito: riprova tra qualche istante.",
          tone: "error",
        });
      }
    });
  }

  function handleDelete() {
    if (!deletingId) return;
    startTransition(async () => {
      try {
        const result = await adminDelete(resourceKey, deletingId);
        setDeletingId(null);
        setToast({
          message: result.ok ? "Elemento eliminato." : (result.error ?? "Eliminazione fallita."),
          tone: result.ok ? "success" : "error",
        });
        if (result.ok) router.refresh();
      } catch {
        setDeletingId(null);
        setToast({
          message: "Eliminazione non riuscita: riprova tra qualche istante.",
          tone: "error",
        });
      }
    });
  }

  function handleUpload(file: File | undefined) {
    if (!file || !imageField) return;
    const formData = new FormData();
    formData.append("file", file);
    setUploading(true);
    startTransition(async () => {
      try {
        const result = await uploadAdminImage(formData);
        if (result.ok && result.data) {
          setValue(imageField.name, result.data.url);
          setToast({ message: "Immagine caricata.", tone: "success" });
        } else {
          setToast({ message: result.error ?? "Caricamento fallito.", tone: "error" });
        }
      } catch {
        setToast({
          message: "Caricamento non riuscito: riprova tra qualche istante.",
          tone: "error",
        });
      } finally {
        setUploading(false);
      }
    });
  }

  function renderField(field: FieldDef) {
    const value = values[field.name];
    const common =
      "w-full rounded-lg border border-cream-300/20 bg-pine-950/60 px-3 py-2 text-sm text-cream-50 outline-none focus:border-gold/60 focus-visible:ring-2 focus-visible:ring-gold/60";

    if (field.readonly) return null;

    return (
      <label key={field.name} className="block">
        <span className="mb-1 block text-xs font-medium text-cream-200/80">
          {field.label}
          {field.required && <span className="ml-1 text-gold">*</span>}
        </span>

        {field.type === "boolean" ? (
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => setValue(field.name, event.target.checked)}
            className="h-4 w-4 accent-gold"
          />
        ) : field.type === "textarea" || field.type === "json" ? (
          <textarea
            value={String(value ?? "")}
            onChange={(event) => setValue(field.name, event.target.value)}
            rows={field.type === "json" ? 4 : 3}
            className={`${common} font-mono`}
            placeholder={field.placeholder}
            required={field.required}
          />
        ) : field.type === "select" ? (
          <select
            value={value === null || value === undefined ? "" : String(value)}
            onChange={(event) => setValue(field.name, event.target.value)}
            className={common}
            required={field.required}
          >
            {field.required ? (
              <option value="" disabled>Seleziona un valore…</option>
            ) : (
              <option value="">— nessuna —</option>
            )}
            {(field.options ?? lookups[field.lookup ?? ""] ?? []).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            type={
              field.type === "number"
                ? "number"
                : field.type === "date"
                  ? "date"
                  : field.type === "datetime"
                    ? "datetime-local"
                    : "text"
            }
            value={value === null || value === undefined ? "" : String(value)}
            onChange={(event) => setValue(field.name, event.target.value)}
            min={field.min}
            max={field.max}
            className={common}
            placeholder={field.placeholder}
            required={field.required}
          />
        )}

        {field.type === "datetime" && (
          <span className="mt-1 block text-[11px] text-cream-200/45">
            Orario Europe/Rome: convertito in UTC al salvataggio.
          </span>
        )}
        {field.help && <span className="mt-1 block text-[11px] text-cream-200/45">{field.help}</span>}

        {imageField?.name === field.name && (
          <span className="mt-2 block">
            <input
              type="file"
              accept={IMAGE_ACCEPT}
              disabled={uploading || pending}
              onChange={(event) => handleUpload(event.target.files?.[0])}
              className="block text-xs text-cream-200/70 file:mr-2 file:rounded-md file:border-0 file:bg-gold/20 file:px-3 file:py-1 file:text-gold-light"
            />
            <span className="mt-1 block text-[11px] text-cream-200/45">{IMAGE_UPLOAD_HINT}</span>
            {uploading && <span className="mt-1 block text-xs text-gold-light">Caricamento…</span>}
            {typeof value === "string" && /^https?:\/\//i.test(value.trim()) && (
              <span className="mt-2 block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={value.trim()}
                  alt={`Anteprima di ${field.label}`}
                  className="h-20 w-20 rounded-lg border border-cream-300/20 bg-pine-950 object-cover"
                />
              </span>
            )}
          </span>
        )}
      </label>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cerca…"
          aria-label="Cerca nella tabella"
          className="min-h-11 w-full max-w-xs rounded-lg border border-cream-300/20 bg-pine-900/70 px-3 py-2 text-sm outline-none focus:border-gold/60 focus-visible:ring-2 focus-visible:ring-gold/60"
        />
        {search && (
          <button
            type="button"
            aria-label="Cancella ricerca"
            onClick={() => setSearch("")}
            className="min-h-11 rounded-lg border border-cream-300/20 px-3 py-2 text-sm text-cream-100 hover:border-cream-300/50"
          >
            Cancella
          </button>
        )}
        <p aria-live="polite" className="w-full text-xs text-cream-200/55">
          {term
            ? `${visibleRows.length} risultati su ${rows.length} elementi`
            : `${rows.length} elementi`}
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="ml-auto min-h-11 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-pine-950 hover:bg-gold-light"
        >
          + {createLabel}
        </button>
      </div>

      {visibleRows.length === 0 ? (
        <EmptyState message="Nessun elemento trovato. Crea il primo elemento o modifica la ricerca." />
      ) : (
        <>
          {/* Su schermi stretti le righe diventano schede, senza scorrimento orizzontale. */}
          <div className="space-y-3 sm:hidden">
            {visibleRows.map((row, index) => (
              <div
                key={String(row.id ?? index)}
                className="rounded-xl border border-cream-300/15 bg-cream-50/[0.03] p-4"
              >
                <p className="font-medium text-cream-50">{rowTitle(row)}</p>
                <dl className="mt-3 space-y-1.5">
                  {resource.listFields
                    .filter((name) => name !== resource.titleField)
                    .map((name) => (
                      <div key={name} className="flex items-baseline justify-between gap-3 text-sm">
                        <dt className="shrink-0 text-xs text-cream-200/55">{fieldLabel(name)}</dt>
                        <dd className="break-words text-right text-cream-100/85">
                          {formatCell(resource.fields.find((field) => field.name === name), row[name], lookups)}
                        </dd>
                      </div>
                    ))}
                </dl>
                <div className="mt-3 flex gap-2 border-t border-cream-300/10 pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(row)}
                    className="min-h-11 rounded-md px-2 py-1 text-xs text-gold-light hover:bg-gold/10"
                  >
                    Modifica
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeletingId(String(row.id))}
                      className="min-h-11 rounded-md px-2 py-1 text-xs text-christmas-red-light hover:bg-christmas-red/10"
                    >
                      Elimina
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-2xl border border-cream-300/15 sm:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-pine-900/70 text-[11px] uppercase tracking-wider text-cream-200/50">
                <tr>
                  {resource.listFields.map((name) => (
                    <th
                      key={name}
                      aria-sort={
                        sort?.field === name
                          ? sort.direction === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      className="px-4 py-3 font-medium"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(name)}
                        className="inline-flex items-center gap-1 rounded hover:text-gold-light"
                      >
                        {fieldLabel(name)}
                        <span aria-hidden="true" className="text-[10px]">
                          {sort?.field === name ? (sort.direction === "asc" ? "↑" : "↓") : "↕"}
                        </span>
                      </button>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right font-medium">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-300/10">
                {visibleRows.map((row, index) => (
                  <tr key={String(row.id ?? index)} className="hover:bg-cream-50/[0.03]">
                    {resource.listFields.map((name) => (
                      <td key={name} className="px-4 py-3 align-top text-cream-100/85">
                        {formatCell(
                          resource.fields.find((field) => field.name === name),
                          row[name],
                          lookups
                        )}
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="min-h-11 rounded-md px-2 py-1 text-xs text-gold-light hover:bg-gold/10"
                      >
                        Modifica
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeletingId(String(row.id))}
                          className="min-h-11 rounded-md px-2 py-1 text-xs text-christmas-red-light hover:bg-christmas-red/10"
                        >
                          Elimina
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal
        open={editing !== null}
        onClose={closeEditor}
        title={isNew ? `Nuovo: ${resource.label}` : `Modifica: ${resource.label}`}
        wide
      >
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          {editableFields.map(renderField)}
          <div className="sm:col-span-2 flex justify-end gap-3 border-t border-cream-300/10 pt-4">
            <button
              type="button"
              onClick={closeEditor}
              className="rounded-lg border border-cream-300/20 px-4 py-2 text-sm"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={pending || uploading}
              className="rounded-lg bg-gold px-5 py-2 text-sm font-semibold text-pine-950 disabled:opacity-60"
            >
              {pending ? "Salvataggio…" : "Salva"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deletingId !== null}
        onCancel={() => setDeletingId(null)}
        onConfirm={handleDelete}
        title="Conferma eliminazione"
        message={deleteMessage}
      />

      {toast && (
        <Toast
          message={toast.message}
          tone={toast.tone}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
