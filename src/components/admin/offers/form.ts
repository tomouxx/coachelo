"use client";

import { useState } from "react";
import { ApiClientError, errorMessage } from "@/components/admin/api";
import type { Status } from "@/components/admin/ui/StatusRegion";

// État d'un formulaire du back-office (specs/05 §1.2) : valeurs en cours,
// dernière version enregistrée, erreurs de champ.

function same(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

export function useDraft<T extends Record<string, unknown>>(initial: T) {
  const [saved, setSaved] = useState<T>(initial);
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const dirty = Object.keys(values).some((k) => !same(values[k], saved[k]));

  function set<K extends keyof T>(key: K, value: T[K]): void {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors(({ [key as string]: _removed, ...rest }) => rest);
  }

  function cancel(): void {
    setValues(saved);
    setErrors({});
  }

  function commit(next: T): void {
    setSaved(next);
    setValues(next);
    setErrors({});
  }

  return { values, saved, errors, setErrors, pending, setPending, dirty, set, cancel, commit };
}

/**
 * Erreurs de champ d'un refus, ramenées au premier segment de leur chemin
 * (`includes.3` devient `includes`).
 */
export function fieldErrors(err: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!(err instanceof ApiClientError)) return out;
  for (const [path, message] of Object.entries(err.fields ?? {})) {
    const key = path.split(".")[0];
    out[key] ??= message;
  }
  return out;
}

export function failureStatus(err: unknown): Status {
  return { tone: "error", text: errorMessage(err) };
}

/** Donne le focus au premier champ en erreur, d'identifiant `<prefix>-<champ>`. */
export function focusFirst(prefix: string, errors: Record<string, string>): void {
  const first = Object.keys(errors)[0];
  if (first) document.getElementById(`${prefix}-${first}`)?.focus();
}

/** Centimes vers une saisie en francs : 120000 → "1200", 2250 → "22.50", null → "". */
export function centsToInput(cents: number | null): string {
  if (cents === null) return "";
  const rest = cents % 100;
  const francs = String(Math.trunc(cents / 100));
  return rest === 0 ? francs : `${francs}.${String(rest).padStart(2, "0")}`;
}

export const inputClass = "field aria-[invalid=true]:border-terracotta-deep";
export const textareaClass =
  "w-full rounded-field border border-line bg-ivory px-4 py-3 text-ink aria-[invalid=true]:border-terracotta-deep";
