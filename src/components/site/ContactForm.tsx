"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

// Formulaire de contact envoyé en JSON à POST /api/contact (specs/06 §6.4,
// specs/07 §3.2), et carte OpenStreetMap insérée au clic.

type Status =
  | { kind: "idle" | "sending" | "done" }
  | { kind: "error"; message: string; fields: Record<string, string> };

const FAILED = "Ton message n'est pas parti. Réessaie dans un instant.";

export interface ContactFormProps {
  topics: string[];
  initialTopic: string;
  successText: string;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="type-small mt-1 text-terracotta-deep">
      {message}
    </p>
  );
}

export function ContactForm({ topics, initialTopic, successText }: ContactFormProps) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const fields = status.kind === "error" ? status.fields : {};

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "");
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: text("firstName"),
          lastName: text("lastName"),
          email: text("email"),
          phone: text("phone"),
          topic: text("topic"),
          message: text("message"),
          consent: data.get("consent") === "on",
          website: text("website"),
        }),
      });
      if (res.ok) {
        setStatus({ kind: "done" });
        return;
      }
      const body = (await res.json().catch(() => null)) as
        | { error?: string; fields?: Record<string, string> }
        | null;
      setStatus({ kind: "error", message: body?.error ?? FAILED, fields: body?.fields ?? {} });
    } catch {
      setStatus({ kind: "error", message: FAILED, fields: {} });
    }
  }

  if (status.kind === "done") {
    return (
      <div role="status" className="card p-6 sm:p-10">
        <p className="type-body-lg text-long">{successText}</p>
      </div>
    );
  }

  const described = (name: string) => (fields[name] ? { "aria-describedby": `${name}-error`, "aria-invalid": true } : {});
  const labelClass = "type-label mb-2 block text-ink";

  return (
    <form onSubmit={onSubmit} className="card relative grid gap-6 p-6 sm:grid-cols-2 sm:p-10">
      <div>
        <label htmlFor="contact-firstName" className={labelClass}>
          Prénom
        </label>
        <input
          id="contact-firstName"
          name="firstName"
          required
          minLength={2}
          maxLength={80}
          autoComplete="given-name"
          className="field"
          {...described("firstName")}
        />
        <FieldError id="firstName-error" message={fields.firstName} />
      </div>
      <div>
        <label htmlFor="contact-lastName" className={labelClass}>
          Nom <span className="normal-case tracking-normal text-ink/80">(facultatif)</span>
        </label>
        <input
          id="contact-lastName"
          name="lastName"
          maxLength={80}
          autoComplete="family-name"
          className="field"
          {...described("lastName")}
        />
        <FieldError id="lastName-error" message={fields.lastName} />
      </div>
      <div>
        <label htmlFor="contact-email" className={labelClass}>
          E-mail
        </label>
        <input
          id="contact-email"
          name="email"
          type="email"
          required
          maxLength={190}
          autoComplete="email"
          className="field"
          {...described("email")}
        />
        <FieldError id="email-error" message={fields.email} />
      </div>
      <div>
        <label htmlFor="contact-phone" className={labelClass}>
          Téléphone <span className="normal-case tracking-normal text-ink/80">(facultatif)</span>
        </label>
        <input
          id="contact-phone"
          name="phone"
          type="tel"
          maxLength={30}
          autoComplete="tel"
          className="field"
          {...described("phone")}
        />
        <FieldError id="phone-error" message={fields.phone} />
      </div>
      {topics.length > 0 && (
        <div className="sm:col-span-2">
          <label htmlFor="contact-topic" className={labelClass}>
            Ce qui t&apos;intéresse
          </label>
          <select
            id="contact-topic"
            name="topic"
            defaultValue={initialTopic}
            className="field"
            {...described("topic")}
          >
            <option value="">Choisis un sujet</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <FieldError id="topic-error" message={fields.topic} />
        </div>
      )}
      <div className="sm:col-span-2">
        <label htmlFor="contact-message" className={labelClass}>
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          minLength={5}
          maxLength={3000}
          rows={6}
          className="field h-auto py-3"
          {...described("message")}
        />
        <FieldError id="message-error" message={fields.message} />
      </div>
      <div className="sm:col-span-2">
        <div className="flex items-start gap-3">
          <input
            id="contact-consent"
            name="consent"
            type="checkbox"
            required
            className="mt-1 h-5 w-5 shrink-0 accent-terracotta-deep"
            {...described("consent")}
          />
          <label htmlFor="contact-consent" className="type-small">
            J&apos;accepte que mes données servent à répondre à ma demande, comme le prévoit la{" "}
            <Link href="/confidentialite" className="text-terracotta-deep underline underline-offset-2">
              politique de confidentialité
            </Link>
            .
          </label>
        </div>
        <FieldError id="consent-error" message={fields.consent} />
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contact-website">Site web</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="sm:col-span-2">
        {status.kind === "error" && (
          <p role="alert" className="mb-4 rounded-field border border-terracotta-deep px-4 py-3 text-terracotta-deep">
            {status.message}
          </p>
        )}
        <button type="submit" disabled={status.kind === "sending"} className="btn-primary w-full">
          {status.kind === "sending" ? "Envoi en cours" : "Envoyer mon message"}
        </button>
      </div>
    </form>
  );
}

/** Bouton qui insère la carte au clic, pour ne joindre aucun tiers sans action (specs/06 §6.4). */
export function ContactMap({ src }: { src: string }) {
  const [shown, setShown] = useState(false);
  if (shown) {
    return (
      <iframe
        src={src}
        title="Carte OpenStreetMap"
        className="aspect-[4/3] w-full rounded-card border border-line"
        loading="lazy"
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <div className="flex aspect-[4/3] w-full items-center justify-center rounded-card border border-line bg-nude">
      <button type="button" onClick={() => setShown(true)} className="btn-secondary-light">
        Afficher la carte
      </button>
    </div>
  );
}
