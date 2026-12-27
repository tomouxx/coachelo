"use client";

import Field, { describedBy } from "@/components/admin/ui/Field";
import { parseTime } from "./format";

// Deux heures saisies en HH:MM (specs/05 §1.2), converties en minutes à l'envoi.

export interface TimeRange {
  start: string;
  end: string;
}

/** Minutes de la plage, ou les erreurs à afficher sous `startMin` et `endMin`. */
export function readRange(r: TimeRange): { startMin: number; endMin: number } | { errors: Record<string, string> } {
  const startMin = parseTime(r.start);
  const endMin = parseTime(r.end);
  const errors: Record<string, string> = {};
  const hint = "Heure au format HH:MM, au quart d'heure (ex. 08:15).";
  if (startMin === null) errors.startMin = hint;
  if (endMin === null) errors.endMin = hint;
  if (startMin !== null && endMin !== null && startMin >= endMin) errors.endMin = "La fin doit suivre le début.";
  if (Object.keys(errors).length > 0 || startMin === null || endMin === null) return { errors };
  return { startMin, endMin };
}

export default function TimeRangeFields({
  idPrefix,
  value,
  errors,
  onChange,
}: {
  idPrefix: string;
  value: TimeRange;
  errors: Record<string, string>;
  onChange: (next: TimeRange) => void;
}) {
  const fields = [
    { key: "start" as const, error: errors.startMin, label: "Début", id: `${idPrefix}-startMin` },
    { key: "end" as const, error: errors.endMin, label: "Fin", id: `${idPrefix}-endMin` },
  ];
  return (
    <div className="grid grid-cols-2 gap-3">
      {fields.map((f) => (
        <Field key={f.key} id={f.id} label={f.label} error={f.error}>
          <input
            id={f.id}
            className="field"
            inputMode="numeric"
            placeholder={f.key === "start" ? "08:00" : "12:00"}
            value={value[f.key]}
            aria-invalid={f.error ? true : undefined}
            aria-describedby={describedBy(f.id, undefined, f.error)}
            onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
          />
        </Field>
      ))}
    </div>
  );
}
