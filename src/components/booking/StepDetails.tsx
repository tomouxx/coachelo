"use client";

import Link from "next/link";
import type { FormEvent, ReactNode } from "react";

// Étape Coordonnées (specs/04 §5, règle 6).

export interface Person {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  goal: string;
  message: string;
  consent: boolean;
  website: string;
}

export const EMPTY_PERSON: Person = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  goal: "",
  message: "",
  consent: false,
  website: "",
};

export const DETAILS_FORM_ID = "reservation-coordonnees";

export interface StepDetailsProps {
  person: Person;
  errors: Record<string, string>;
  onChange: (patch: Partial<Person>) => void;
  onSubmit: () => void;
}

type TextKey = Exclude<keyof Person, "consent">;

export function StepDetails({ person, errors, onChange, onSubmit }: StepDetailsProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  const text = (name: TextKey) => ({
    id: `champ-${name}`,
    name,
    value: person[name],
    onChange: (e: { currentTarget: { value: string } }) => onChange({ [name]: e.currentTarget.value }),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `erreur-${name}` : undefined,
  });

  return (
    <form id={DETAILS_FORM_ID} onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
      <Row name="firstName" label="Prénom" error={errors.firstName}>
        <input {...text("firstName")} className="field" type="text" required minLength={2} maxLength={80} autoComplete="given-name" />
      </Row>
      <Row name="lastName" label="Nom" error={errors.lastName}>
        <input {...text("lastName")} className="field" type="text" required minLength={2} maxLength={80} autoComplete="family-name" />
      </Row>
      <Row name="email" label="E-mail" error={errors.email}>
        <input {...text("email")} className="field" type="email" required maxLength={190} autoComplete="email" />
      </Row>
      <Row name="phone" label="Téléphone" error={errors.phone}>
        <input {...text("phone")} className="field" type="tel" required minLength={6} maxLength={30} autoComplete="tel" />
      </Row>
      <Row name="goal" label="Ton objectif (facultatif)" error={errors.goal} wide>
        <input {...text("goal")} className="field" type="text" maxLength={500} />
      </Row>
      <Row name="message" label="Message (facultatif)" error={errors.message} wide>
        <textarea {...text("message")} className="field h-auto min-h-28 py-3" rows={4} maxLength={2000} />
      </Row>

      <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="champ-website">Site web</label>
        <input {...text("website")} type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="sm:col-span-2">
        <label className="type-small flex items-start gap-3 text-ink">
          <input
            type="checkbox"
            name="consent"
            required
            checked={person.consent}
            onChange={(e) => onChange({ consent: e.currentTarget.checked })}
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? "erreur-consent" : undefined}
            className="mt-1 h-5 w-5 shrink-0 accent-terracotta-deep"
          />
          <span>
            J&apos;accepte que mes coordonnées servent à traiter ma demande, selon la{" "}
            <Link href="/confidentialite" className="text-terracotta-deep underline">
              politique de confidentialité
            </Link>
            .
          </span>
        </label>
        <FieldError name="consent" error={errors.consent} />
      </div>
    </form>
  );
}

function Row({
  name,
  label,
  error,
  wide = false,
  children,
}: {
  name: string;
  label: string;
  error?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={`champ-${name}`} className="type-small mb-1.5 block font-medium text-ink">
        {label}
      </label>
      {children}
      <FieldError name={name} error={error} />
    </div>
  );
}

function FieldError({ name, error }: { name: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={`erreur-${name}`} role="alert" className="type-small mt-1 text-terracotta-deep">
      {error}
    </p>
  );
}
