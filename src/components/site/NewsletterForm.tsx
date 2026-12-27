"use client";

import { useState, type FormEvent } from "react";

// Inscription à la newsletter du pied de page (specs/06 §2.4, specs/07 §7.2).

type Status = { kind: "idle" | "sending" } | { kind: "done" } | { kind: "error"; message: string };

export function NewsletterForm() {
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.get("email"), website: data.get("website") ?? "" }),
      });
      if (res.ok) {
        setStatus({ kind: "done" });
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setStatus({ kind: "error", message: body?.error ?? "L'inscription n'a pas abouti. Réessaie plus tard." });
    } catch {
      setStatus({ kind: "error", message: "L'inscription n'a pas abouti. Réessaie plus tard." });
    }
  }

  if (status.kind === "done") {
    return (
      <p role="status" className="type-small text-ivory">
        Merci, ton inscription est enregistrée.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label htmlFor="newsletter-email" className="type-small text-ivory/80">
        Ton e-mail
      </label>
      <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
        <input
          id="newsletter-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="field min-w-0 flex-1"
        />
        <button type="submit" disabled={status.kind === "sending"} className="btn-primary shrink-0">
          S&apos;inscrire
        </button>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="newsletter-website">Site web</label>
        <input id="newsletter-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {status.kind === "error" && (
        <p role="alert" className="type-small text-rose-light">
          {status.message}
        </p>
      )}
    </form>
  );
}
