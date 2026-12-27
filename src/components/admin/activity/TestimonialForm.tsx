"use client";

import { useState, type FormEvent } from "react";
import { ApiClientError, errorMessage } from "@/components/admin/api";
import Field, { describedBy } from "@/components/admin/ui/Field";
import type { Status } from "@/components/admin/ui/StatusRegion";

// Champs d'un témoignage : nom, programme (190), citation (5 à 1 200) (specs/05 §5.4).

export interface TestimonialValues {
  name: string;
  program: string;
  quote: string;
}

const LIMITS = { name: 190, program: 190, quote: 1200 };

export default function TestimonialForm({
  idPrefix,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  onStatus,
}: {
  idPrefix: string;
  initial: TestimonialValues;
  submitLabel: string;
  /** Envoie les valeurs ; une `ApiClientError` y est affichée champ par champ. */
  onSubmit: (values: TestimonialValues) => Promise<void>;
  onCancel?: () => void;
  onStatus: (s: Status) => void;
}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  function fail(fields: Record<string, string>, text: string) {
    setErrors(fields);
    onStatus({ tone: "error", text });
    const first = (["name", "program", "quote"] as const).find((k) => fields[k]);
    if (first) document.getElementById(`${idPrefix}-${first}`)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (!values.name.trim()) local.name = "Indique un nom.";
    if (values.quote.trim().length < 5) local.quote = "5 caractères au moins.";
    if (Object.keys(local).length > 0) return fail(local, "Certains champs sont invalides.");
    setPending(true);
    try {
      await onSubmit(values);
      setErrors({});
    } catch (err) {
      fail(err instanceof ApiClientError ? (err.fields ?? {}) : {}, errorMessage(err));
    }
    setPending(false);
  }

  const input = (key: "name" | "program", label: string) => {
    const id = `${idPrefix}-${key}`;
    return (
      <Field id={id} label={label} error={errors[key]} count={{ length: values[key].length, max: LIMITS[key] }}>
        <input
          id={id}
          className="field"
          maxLength={LIMITS[key]}
          value={values[key]}
          aria-describedby={describedBy(id, undefined, errors[key])}
          onChange={(e) => setValues({ ...values, [key]: e.target.value })}
        />
      </Field>
    );
  };
  const quoteId = `${idPrefix}-quote`;

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {input("name", "Nom")}
        {input("program", "Programme suivi (facultatif)")}
      </div>
      <Field id={quoteId} label="Citation" error={errors.quote} count={{ length: values.quote.length, max: LIMITS.quote }}>
        <textarea
          id={quoteId}
          className="field min-h-28"
          maxLength={LIMITS.quote}
          value={values.quote}
          aria-describedby={describedBy(quoteId, undefined, errors.quote)}
          onChange={(e) => setValues({ ...values, quote: e.target.value })}
        />
      </Field>
      <div className="flex flex-wrap justify-end gap-3">
        {onCancel && (
          <button type="button" className="btn-secondary-light" onClick={onCancel} disabled={pending}>
            Annuler
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={pending}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
