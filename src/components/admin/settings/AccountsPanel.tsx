"use client";

import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ApiClientError, apiFetch, errorMessage } from "@/components/admin/api";
import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import Field, { describedBy } from "@/components/admin/ui/Field";
import StatusRegion, { SAVED, type Status } from "@/components/admin/ui/StatusRegion";

// Onglet Comptes : liste, ajout, suppression (specs/05 §2, specs/07 §2.7).

export interface AccountView {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

const EMPTY = { email: "", name: "", password: "" };
type Values = typeof EMPTY;

const FIELDS: { name: keyof Values; label: string; type: string; autoComplete: string }[] = [
  { name: "name", label: "Nom", type: "text", autoComplete: "off" },
  { name: "email", label: "E-mail", type: "email", autoComplete: "off" },
  { name: "password", label: "Mot de passe", type: "password", autoComplete: "new-password" },
];

export default function AccountsPanel({ accounts: initial, currentUserId }: { accounts: AccountView[]; currentUserId: string }) {
  const [accounts, setAccounts] = useState(initial);
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState(false);
  const [toDelete, setToDelete] = useState<AccountView | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (values.password.length < 12) {
      setErrors({ password: "12 caractères au moins." });
      setStatus({ tone: "error", text: "Le mot de passe doit compter 12 caractères au moins." });
      document.getElementById("account-password")?.focus();
      return;
    }
    setPending(true);
    setStatus(null);
    try {
      const created = await apiFetch<AccountView>("POST", "/api/admin/users", values);
      setAccounts((list) => [...list, created]);
      setValues(EMPTY);
      setErrors({});
      setStatus(SAVED);
    } catch (err) {
      const fields = err instanceof ApiClientError ? (err.fields ?? {}) : {};
      setErrors(fields);
      setStatus({ tone: "error", text: errorMessage(err) });
      const first = Object.keys(fields)[0];
      if (first) document.getElementById(`account-${first}`)?.focus();
    }
    setPending(false);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setPending(true);
    try {
      await apiFetch("DELETE", `/api/admin/users/${toDelete.id}`);
      setAccounts((list) => list.filter((a) => a.id !== toDelete.id));
      setStatus(SAVED);
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
    setToDelete(null);
    setPending(false);
  }

  return (
    <div className="space-y-8">
      <ul className="divide-y divide-line rounded-field border border-line bg-ivory">
        {accounts.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">
                {a.name}
                {a.id === currentUserId && <span className="ml-2 text-sm font-normal text-taupe">(toi)</span>}
              </p>
              <p className="truncate text-sm text-taupe">{a.email}</p>
            </div>
            {a.id !== currentUserId && (
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-field text-terracotta-deep hover:bg-nude"
                aria-label={`Supprimer le compte de ${a.name}`}
                onClick={() => setToDelete(a)}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <h3 className="type-h4 text-ink">Ajouter un compte</h3>
        {FIELDS.map((f) => {
          const id = `account-${f.name}`;
          const help = f.name === "password" ? "12 caractères au moins." : undefined;
          return (
            <Field key={f.name} id={id} label={f.label} help={help} error={errors[f.name]}>
              <input
                id={id}
                type={f.type}
                className="field"
                autoComplete={f.autoComplete}
                value={values[f.name]}
                aria-invalid={errors[f.name] ? true : undefined}
                aria-describedby={describedBy(id, help, errors[f.name])}
                onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
              />
            </Field>
          );
        })}
        <button type="submit" className="btn-primary" disabled={pending}>
          Ajouter le compte
        </button>
      </form>

      <StatusRegion status={status} />
      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce compte ?"
        message={toDelete ? `${toDelete.name} ne pourra plus se connecter au back-office.` : ""}
        pending={pending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
