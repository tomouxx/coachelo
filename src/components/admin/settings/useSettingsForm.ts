"use client";

import { useState } from "react";
import { ApiClientError, apiFetch, errorMessage } from "@/components/admin/api";
import { SAVED, type Status } from "@/components/admin/ui/StatusRegion";
import type { Settings } from "@/lib/settings/registry";

// État d'un écran de réglages (specs/05 §1.2 et §6) : valeurs en cours,
// dernière version enregistrée, envoi des seules clés modifiées.

export function settingId(key: string): string {
  return `setting-${key.replace(/\./g, "-")}`;
}

function focusFirst(keys: string[]): void {
  const first = keys[0];
  if (first) document.getElementById(settingId(first))?.focus();
}

/** Clés d'erreur de champ renvoyées par l'API (`values.<clé>`), ramenées à la clé du réglage. */
function fieldErrors(fields: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, message] of Object.entries(fields ?? {})) out[path.replace(/^values\./, "")] = message;
  return out;
}

export function useSettingsForm(initial: Settings) {
  const [saved, setSaved] = useState<Settings>(initial);
  const [values, setValues] = useState<Settings>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState(false);

  const changed = Object.keys(values).filter((k) => values[k] !== saved[k]);

  function set(key: string, value: string): void {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors(({ [key]: _removed, ...rest }) => rest);
  }

  function cancel(): void {
    setValues(saved);
    setErrors({});
    setStatus(null);
  }

  /** `check` renvoie les erreurs relevées avant l'envoi, par clé. */
  async function save(check?: (values: Settings) => Record<string, string>): Promise<void> {
    const local = check?.(values) ?? {};
    if (Object.keys(local).length > 0) {
      setErrors(local);
      setStatus({ tone: "error", text: Object.values(local)[0] });
      focusFirst(Object.keys(local));
      return;
    }
    const payload = Object.fromEntries(changed.map((k) => [k, values[k]]));
    setPending(true);
    setStatus(null);
    try {
      const res = await apiFetch<{ values: Settings }>("PUT", "/api/admin/settings", { values: payload });
      setSaved(res.values);
      setValues(res.values);
      setErrors({});
      setStatus(SAVED);
    } catch (err) {
      const fields = err instanceof ApiClientError ? fieldErrors(err.fields) : {};
      setErrors(fields);
      setStatus({ tone: "error", text: errorMessage(err) });
      focusFirst(Object.keys(fields));
    }
    setPending(false);
  }

  return { values, errors, status, pending, dirty: changed.length > 0, set, cancel, save };
}

export type SettingsForm = ReturnType<typeof useSettingsForm>;
