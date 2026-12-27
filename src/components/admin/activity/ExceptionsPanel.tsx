"use client";

import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { ExceptionView } from "@/app/api/admin/availability-exceptions/schema";
import { ApiClientError, apiFetch, errorMessage } from "@/components/admin/api";
import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import Field, { describedBy } from "@/components/admin/ui/Field";
import StatusRegion, { SAVED, type Status } from "@/components/admin/ui/StatusRegion";
import { formatDay } from "@/lib/time/zurich";
import { formatTime } from "./format";
import TimeRangeFields, { readRange, type TimeRange } from "./TimeRangeFields";

// Exceptions datées : fermeture du jour ou plage particulière (specs/05 §5.2). Le
// jour est saisi par un champ date et transmis tel quel, sans objet Date.

const NOTE_MAX = 190;
const EMPTY = { day: "", allDayOff: true, range: { start: "", end: "" } as TimeRange, note: "" };

function sortExceptions(list: ExceptionView[]): ExceptionView[] {
  return [...list].sort((a, b) => a.day.localeCompare(b.day) || (a.startMin ?? -1) - (b.startMin ?? -1));
}

function describe(e: ExceptionView): string {
  if (e.allDayOff || e.startMin === null || e.endMin === null) return "Fermé toute la journée";
  return `Ouvert de ${formatTime(e.startMin)} à ${formatTime(e.endMin)} seulement`;
}

export default function ExceptionsPanel({ initial, today }: { initial: ExceptionView[]; today: string }) {
  const [list, setList] = useState(() => sortExceptions(initial));
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState(false);
  const [toDelete, setToDelete] = useState<ExceptionView | null>(null);

  function fail(fields: Record<string, string>, text: string) {
    setErrors(fields);
    setStatus({ tone: "error", text });
    const first = ["day", "startMin", "endMin", "note"].find((k) => fields[k]);
    if (first) document.getElementById(`exception-${first}`)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    if (!form.day) return fail({ day: "Choisis une date." }, "Certains champs sont invalides.");
    let minutes: { startMin: number | null; endMin: number | null } = { startMin: null, endMin: null };
    if (!form.allDayOff) {
      const read = readRange(form.range);
      if ("errors" in read) return fail(read.errors, "Certains champs sont invalides.");
      minutes = read;
    }
    setPending(true);
    try {
      const created = await apiFetch<ExceptionView>("POST", "/api/admin/availability-exceptions", {
        day: form.day,
        allDayOff: form.allDayOff,
        ...minutes,
        note: form.note,
      });
      setList((l) => sortExceptions([...l, created]));
      setForm(EMPTY);
      setErrors({});
      setStatus(SAVED);
    } catch (err) {
      fail(err instanceof ApiClientError ? (err.fields ?? {}) : {}, errorMessage(err));
    }
    setPending(false);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setPending(true);
    try {
      await apiFetch("DELETE", `/api/admin/availability-exceptions/${toDelete.id}`);
      setList((l) => l.filter((e) => e.id !== toDelete.id));
      setStatus(SAVED);
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
    setToDelete(null);
    setPending(false);
  }

  return (
    <section aria-labelledby="exceptions-title" className="mt-10 grid gap-6 lg:grid-cols-2">
      <div className="rounded-card bg-ivory p-6 shadow-card">
        <h2 id="exceptions-title" className="type-h3 text-ink">
          Exceptions
        </h2>
        <p className="mt-2 text-sm text-taupe">
          Un jour de fermeture, ou des horaires différents pour une date précise. Ce jour-là, tes plages de la semaine ne
          comptent plus.
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field id="exception-day" label="Date" error={errors.day}>
            <input
              id="exception-day"
              type="date"
              className="field"
              min={today}
              value={form.day}
              aria-describedby={describedBy("exception-day", undefined, errors.day)}
              onChange={(e) => setForm({ ...form, day: e.target.value })}
            />
          </Field>
          <label className="flex items-center gap-3 text-sm text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 accent-terracotta-deep"
              checked={form.allDayOff}
              onChange={(e) => setForm({ ...form, allDayOff: e.target.checked })}
            />
            Fermé toute la journée
          </label>
          {!form.allDayOff && (
            <TimeRangeFields idPrefix="exception" value={form.range} errors={errors} onChange={(range) => setForm({ ...form, range })} />
          )}
          <Field id="exception-note" label="Note (facultative)" error={errors.note} count={{ length: form.note.length, max: NOTE_MAX }}>
            <input
              id="exception-note"
              className="field"
              maxLength={NOTE_MAX}
              value={form.note}
              aria-describedby={describedBy("exception-note", undefined, errors.note)}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
            />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StatusRegion status={status} />
            <button type="submit" className="btn-primary" disabled={pending}>
              Ajouter l&apos;exception
            </button>
          </div>
        </form>
      </div>

      <div className="self-start rounded-card bg-ivory p-6 shadow-card">
        <h3 className="type-h4 text-ink">Exceptions à venir</h3>
        {list.length === 0 && <p className="mt-3 text-sm text-taupe">Aucune exception à venir.</p>}
        <ul className="mt-3 divide-y divide-line">
          {list.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-3 py-3">
              <div>
                <p className="font-medium text-ink">{formatDay(e.day, "long")}</p>
                <p className="text-sm text-taupe">{describe(e)}</p>
                {e.note && <p className="text-sm text-ink">{e.note}</p>}
              </div>
              <button
                type="button"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-field text-terracotta-deep hover:bg-nude"
                onClick={() => setToDelete(e)}
                aria-label={`Supprimer l'exception du ${formatDay(e.day, "long")}`}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer cette exception ?"
        message="Ce jour-là, tes plages habituelles de la semaine s'appliqueront de nouveau."
        pending={pending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </section>
  );
}
