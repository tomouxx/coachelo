import type { ReactNode } from "react";

// Libellé, aide, erreur et compteur d'un champ (specs/05 §1.2).

export interface FieldProps {
  id: string;
  label: string;
  help?: string;
  error?: string;
  /** Compteur « longueur/maximum » affiché à droite du libellé. */
  count?: { length: number; max: number };
  /** Action placée à droite du libellé, ex. « Texte par défaut ». */
  action?: ReactNode;
  /** Place l'aide sous le libellé, avant le contrôle : pour une photo, elle dit où l'image s'affiche. */
  helpFirst?: boolean;
  children: ReactNode;
}

export function describedBy(id: string, help?: string, error?: string): string | undefined {
  const ids = [help ? `${id}-help` : "", error ? `${id}-error` : ""].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export default function Field({ id, label, help, error, count, action, helpFirst = false, children }: FieldProps) {
  const over = count !== undefined && count.length > count.max;
  const helpLine = help ? (
    <p id={`${id}-help`} className="text-sm text-taupe">
      {help}
    </p>
  ) : null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label id={`${id}-label`} htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        <div className="flex items-baseline gap-3">
          {action}
          {count && (
            <span className={`text-xs ${over ? "text-terracotta-deep" : "text-taupe"}`}>
              {count.length}/{count.max}
            </span>
          )}
        </div>
      </div>
      {helpFirst && helpLine}
      {children}
      {!helpFirst && helpLine}
      {error && (
        <p id={`${id}-error`} className="text-sm text-terracotta-deep">
          {error}
        </p>
      )}
    </div>
  );
}
