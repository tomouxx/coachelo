"use client";

import { useState, type FormEvent } from "react";
import { ApiClientError, apiFetch, errorMessage } from "@/components/admin/api";
import Field, { describedBy } from "@/components/admin/ui/Field";
import StatusRegion, { type Status } from "@/components/admin/ui/StatusRegion";

// Changement de mot de passe, onglet Mon compte (specs/05 §2).

const MIN = 12;
const EMPTY = { currentPassword: "", newPassword: "", confirmation: "" };
type Values = typeof EMPTY;

const LABELS: Record<keyof Values, string> = {
  currentPassword: "Mot de passe actuel",
  newPassword: "Nouveau mot de passe",
  confirmation: "Confirmation",
};

const AUTOCOMPLETE: Record<keyof Values, string> = {
  currentPassword: "current-password",
  newPassword: "new-password",
  confirmation: "new-password",
};

function check(v: Values): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!v.currentPassword) errors.currentPassword = "Indique ton mot de passe actuel.";
  if (v.newPassword.length < MIN) errors.newPassword = `${MIN} caractères au moins.`;
  if (v.confirmation !== v.newPassword) errors.confirmation = "Les deux mots de passe ne correspondent pas.";
  return errors;
}

export default function PasswordForm() {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState(false);

  function fail(fields: Record<string, string>, text: string) {
    setErrors(fields);
    setStatus({ tone: "error", text });
    const first = Object.keys(fields)[0];
    if (first) document.getElementById(`pw-${first}`)?.focus();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local = check(values);
    if (Object.keys(local).length > 0) return fail(local, "Certains champs sont invalides.");
    setPending(true);
    setStatus(null);
    try {
      await apiFetch("POST", "/api/admin/account/password", {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      setValues(EMPTY);
      setErrors({});
      setStatus({ tone: "success", text: "Mot de passe changé" });
    } catch (err) {
      fail(err instanceof ApiClientError ? (err.fields ?? {}) : {}, errorMessage(err));
    }
    setPending(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <h3 className="type-h4 text-ink">Changer mon mot de passe</h3>
      {(Object.keys(EMPTY) as (keyof Values)[]).map((name) => {
        const id = `pw-${name}`;
        const n = values.newPassword.length;
        const help = name === "newPassword" ? `${MIN} caractères au moins. ${n} caractère${n > 1 ? "s" : ""} saisi${n > 1 ? "s" : ""}.` : undefined;
        return (
          <Field
            key={name}
            id={id}
            label={LABELS[name]}
            error={errors[name]}
            help={help}
          >
            <input
              id={id}
              type="password"
              className="field"
              autoComplete={AUTOCOMPLETE[name]}
              value={values[name]}
              aria-invalid={errors[name] ? true : undefined}
              aria-describedby={describedBy(id, help, errors[name])}
              onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
            />
          </Field>
        );
      })}
      <button type="submit" className="btn-primary" disabled={pending}>
        {pending ? "Enregistrement…" : "Changer mon mot de passe"}
      </button>
      <StatusRegion status={status} />
    </form>
  );
}
