"use client";

import { Trash2 } from "lucide-react";
import { apiFetch } from "@/components/admin/api";
import Field, { describedBy } from "@/components/admin/ui/Field";
import SaveBar from "@/components/admin/ui/SaveBar";
import { SAVED } from "@/components/admin/ui/StatusRegion";
import Switch from "@/components/admin/ui/Switch";
import type { AdminFormula } from "@/lib/catalog/admin-views";
import { parsePriceInput } from "@/lib/catalog/pricing";
import type { BookingMode } from "@/lib/catalog/types";
import { useOffers } from "./context";
import { centsToInput, failureStatus, fieldErrors, focusFirst, inputClass, textareaClass, useDraft } from "./form";

// Champs d'une formule (specs/05 §3.2). Les prix se saisissent en francs et
// circulent en centimes (specs/05 §4.3).

const MODES: { value: BookingMode; label: string }[] = [
  { value: "SLOT", label: "Sur créneau" },
  { value: "REQUEST", label: "Sur demande" },
  { value: "NONE", label: "Non réservable" },
];
const PRICE_HELP = "Exemple : 1 200 ou 22,50";
const PRICE_ERROR = "Montant invalide. Exemple : 1 200 ou 22,50.";

function draftOf(f: AdminFormula | null) {
  return {
    label: f?.label ?? "",
    detail: f?.detail ?? "",
    launchPrice: centsToInput(f?.launchPriceCents ?? null),
    fullPrice: centsToInput(f?.fullPriceCents ?? null),
    installments: String(f?.installments ?? 1),
    unit: f?.unit ?? "",
    priceText: f?.priceText ?? "",
    bookingMode: (f?.bookingMode ?? "REQUEST") as BookingMode,
    durationMin: f?.durationMin === null || f?.durationMin === undefined ? "" : String(f.durationMin),
    adminNote: f?.adminNote ?? "",
    visible: f?.visible ?? true,
  };
}
type Draft = ReturnType<typeof draftOf>;

/** Corps de la requête, ou les erreurs relevées avant l'envoi (clés de l'API). */
function toBody(v: Draft): { body?: Record<string, unknown>; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const price = (text: string, key: string) => {
    try {
      return parsePriceInput(text);
    } catch {
      errors[key] = PRICE_ERROR;
      return null;
    }
  };
  const launchPriceCents = price(v.launchPrice, "launchPriceCents");
  const fullPriceCents = price(v.fullPrice, "fullPriceCents");
  const installments = Number(v.installments);
  if (!Number.isInteger(installments) || installments < 1 || installments > 12) errors.installments = "Entre 1 et 12.";
  const durationMin = v.bookingMode === "SLOT" ? Number(v.durationMin) : null;
  if (durationMin !== null && (v.durationMin.trim() === "" || !Number.isInteger(durationMin) || durationMin < 10 || durationMin > 240)) {
    errors.durationMin = "Une durée entre 10 et 240 minutes.";
  }
  if (Object.keys(errors).length > 0) return { errors };
  const { launchPrice: _l, fullPrice: _f, ...rest } = v;
  return { body: { ...rest, launchPriceCents, fullPriceCents, installments, durationMin }, errors };
}

export default function FormulaForm({
  offerId,
  formula,
  onDelete,
  onCreated,
  onCancelCreate,
}: {
  offerId: string;
  formula: AdminFormula | null;
  onDelete?: () => void;
  onCreated?: () => void;
  onCancelCreate?: () => void;
}) {
  const { notify, replaceFormula } = useOffers();
  const form = useDraft(draftOf(formula));
  const { values: v, errors } = form;
  const prefix = `formula-${formula?.id ?? "new"}`;
  const id = (field: string) => `${prefix}-${field}`;

  async function save() {
    const { body, errors: local } = toBody(v);
    if (!body) {
      form.setErrors(local);
      notify({ tone: "error", text: "Certains champs sont invalides." });
      focusFirst(prefix, local);
      return;
    }
    form.setPending(true);
    try {
      const saved = formula
        ? await apiFetch<AdminFormula>("PATCH", `/api/admin/formulas/${formula.id}`, { ...body, updatedAt: formula.updatedAt })
        : await apiFetch<AdminFormula>("POST", "/api/admin/formulas", { ...body, offerId });
      replaceFormula(saved);
      form.commit(draftOf(saved));
      notify(SAVED);
      onCreated?.();
    } catch (err) {
      const fields = fieldErrors(err);
      form.setErrors(fields);
      notify(failureStatus(err));
      focusFirst(prefix, fields);
    }
    form.setPending(false);
  }

  const input = (field: keyof Draft, apiField: string, label: string, opts: { max?: number; help?: string; inputMode?: "decimal" | "numeric" } = {}) => {
    const value = String(v[field]);
    const error = errors[apiField];
    return (
      <Field id={id(apiField)} label={label} help={opts.help} error={error} count={opts.max ? { length: value.length, max: opts.max } : undefined}>
        <input
          id={id(apiField)}
          className={inputClass}
          value={value}
          inputMode={opts.inputMode}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id(apiField), opts.help, error)}
          onChange={(e) => form.set(field, e.target.value as never)}
        />
      </Field>
    );
  };

  return (
    <div className="space-y-5">
      {input("label", "label", "Libellé", { max: 120 })}
      {input("detail", "detail", "Précision", { max: 120 })}
      <div className="grid gap-4 sm:grid-cols-2">
        {input("launchPrice", "launchPriceCents", "Tarif de lancement (CHF)", { help: PRICE_HELP, inputMode: "decimal" })}
        {input("fullPrice", "fullPriceCents", "Tarif plein (CHF)", { help: PRICE_HELP, inputMode: "decimal" })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {input("installments", "installments", "Paiement en plusieurs fois", { inputMode: "numeric", help: "1 pour un paiement unique" })}
        {input("unit", "unit", "Unité", { max: 40, help: "Exemple : par mois" })}
      </div>
      {input("priceText", "priceText", "Texte à la place du prix", { max: 60, help: "Affiché quand les deux tarifs sont vides." })}
      <fieldset>
        <legend className="text-sm font-medium text-ink">Réservation</legend>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
          {MODES.map((m) => (
            <label key={m.value} className="flex items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name={id("bookingMode")}
                className="h-4 w-4 accent-terracotta-deep"
                checked={v.bookingMode === m.value}
                onChange={() => form.set("bookingMode", m.value)}
              />
              {m.label}
            </label>
          ))}
        </div>
      </fieldset>
      {v.bookingMode === "SLOT" && input("durationMin", "durationMin", "Durée du rendez-vous (minutes)", { inputMode: "numeric" })}
      <Field id={id("adminNote")} label="Note interne" help="Jamais affichée sur le site." error={errors.adminNote} count={{ length: v.adminNote.length, max: 500 }}>
        <textarea
          id={id("adminNote")}
          rows={2}
          className={textareaClass}
          value={v.adminNote}
          aria-invalid={errors.adminNote ? true : undefined}
          onChange={(e) => form.set("adminNote", e.target.value)}
        />
      </Field>
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium text-ink">Visible sur le site</span>
        <Switch id={id("visible")} checked={v.visible} onChange={(on) => form.set("visible", on)} label="Formule visible sur le site" />
      </div>

      {formula ? (
        <>
          {onDelete && (
            <button type="button" onClick={onDelete} className="inline-flex items-center gap-2 text-sm font-medium text-terracotta-deep hover:underline">
              <Trash2 aria-hidden className="h-4 w-4" />
              Supprimer la formule
            </button>
          )}
          <SaveBar dirty={form.dirty} pending={form.pending} onSave={() => void save()} onCancel={form.cancel} />
        </>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-primary" disabled={form.pending} onClick={() => void save()}>
            Ajouter la formule
          </button>
          <button type="button" className="btn-secondary-light" onClick={onCancelCreate}>
            Annuler
          </button>
        </div>
      )}
    </div>
  );
}
