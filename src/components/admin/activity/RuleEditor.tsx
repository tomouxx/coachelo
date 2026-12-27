"use client";

import { useState, type FormEvent } from "react";
import type { RuleView } from "@/app/api/admin/availability-rules/schema";
import { ApiClientError, apiFetch, errorMessage } from "@/components/admin/api";
import type { Status } from "@/components/admin/ui/StatusRegion";
import { formatTime } from "./format";
import TimeRangeFields, { readRange, type TimeRange } from "./TimeRangeFields";

// Formulaire d'ajout ou de modification d'une plage hebdomadaire (specs/05 §5.2).

export default function RuleEditor({
  weekday,
  rule,
  onSaved,
  onCancel,
  onStatus,
}: {
  weekday: number;
  rule?: RuleView;
  onSaved: (rule: RuleView) => void;
  onCancel: () => void;
  onStatus: (s: Status) => void;
}) {
  const idPrefix = `rule-${rule?.id ?? `new-${weekday}`}`;
  const [range, setRange] = useState<TimeRange>({
    start: rule ? formatTime(rule.startMin) : "",
    end: rule ? formatTime(rule.endMin) : "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  function fail(fields: Record<string, string>, text: string) {
    setErrors(fields);
    onStatus({ tone: "error", text });
    const first = ["startMin", "endMin"].find((k) => fields[k]);
    if (first) document.getElementById(`${idPrefix}-${first}`)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const read = readRange(range);
    if ("errors" in read) return fail(read.errors, "Certains champs sont invalides.");
    setPending(true);
    try {
      const saved = rule
        ? await apiFetch<RuleView>("PATCH", `/api/admin/availability-rules/${rule.id}`, read)
        : await apiFetch<RuleView>("POST", "/api/admin/availability-rules", { weekday, ...read });
      setErrors({});
      onSaved(saved);
    } catch (err) {
      fail(err instanceof ApiClientError ? (err.fields ?? {}) : {}, errorMessage(err));
    }
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-field border border-line bg-white/60 p-3">
      <TimeRangeFields idPrefix={idPrefix} value={range} errors={errors} onChange={setRange} />
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secondary-light" onClick={onCancel} disabled={pending}>
          Annuler
        </button>
        <button type="submit" className="btn-primary" disabled={pending}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}
