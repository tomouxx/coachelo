import type { InputHTMLAttributes } from "react";

// Éléments communs aux formulaires publics (contact, réservation) : une
// seule convention d'identifiants et un seul champ leurre.

export const SENDING_LABEL = "Envoi en cours…";

/** Identifiant du message d'erreur d'un champ, cible de son aria-describedby. */
export function errorId(name: string): string {
  return `erreur-${name}`;
}

export function FieldError({ name, error }: { name: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={errorId(name)} role="alert" className="type-small mt-1 text-terracotta-deep">
      {error}
    </p>
  );
}

/** Champ leurre `website`, hors écran et hors tabulation (specs/07 §4.3). */
export function Honeypot({ id, ...input }: { id: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
      <label htmlFor={id}>Site web</label>
      <input {...input} id={id} name="website" type="text" tabIndex={-1} autoComplete="off" />
    </div>
  );
}
