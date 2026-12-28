"use client";

import { History, StickyNote } from "lucide-react";
import { useState } from "react";
import Switch from "@/components/admin/ui/Switch";
import type { AdminFamily } from "@/lib/catalog/admin-views";
import { formatPrice, parsePriceInput } from "@/lib/catalog/pricing";
import { cellId, type Drafts, type RowDraft } from "./rows";

// Tableau unique des tarifs (specs/05 §4.1 et §4.2), groupé par famille puis
// par offre. Chaque cellule est un champ : un clic ou Tab y entre directement.

type Field = keyof RowDraft;

const CELL =
  "w-full min-w-0 rounded-field border border-transparent bg-transparent px-2 py-1.5 text-ink hover:border-line focus:border-terracotta-deep focus:bg-ivory focus:outline-none aria-[invalid=true]:border-terracotta-deep";

function PriceCell({ id, label, value, error, onChange }: { id: string; label: string; value: string; error?: string; onChange: (v: string) => void }) {
  const [focused, setFocused] = useState(false);
  let shown = value;
  if (!focused) {
    try {
      const cents = parsePriceInput(value);
      shown = cents === null ? "" : formatPrice(cents);
    } catch {
      shown = value;
    }
  }
  return (
    <input
      id={id}
      aria-label={label}
      inputMode="decimal"
      className={`${CELL} text-right tabular-nums`}
      value={shown}
      placeholder="vide"
      aria-invalid={error ? true : undefined}
      title={error}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export default function PriceTable({
  families,
  drafts,
  changed,
  errors,
  onChange,
  onHistory,
}: {
  families: AdminFamily[];
  drafts: Drafts;
  changed: Set<string>;
  errors: Record<string, string>;
  onChange: (id: string, field: Field, value: string | boolean) => void;
  onHistory: (id: string) => void;
}) {
  const err = (id: string, field: string) => errors[`rows.${id}.${field}`];
  const text = (id: string, field: Field, label: string, extra = "") => (
    <input
      id={cellId(id, field)}
      aria-label={label}
      className={`${CELL} ${extra}`}
      value={String(drafts[id][field])}
      aria-invalid={err(id, field) ? true : undefined}
      title={err(id, field)}
      onChange={(e) => onChange(id, field, e.target.value)}
    />
  );

  return (
    <div className="overflow-x-auto rounded-card border border-line bg-ivory shadow-card">
      <table className="w-full min-w-[64rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-taupe">
            <th scope="col" className="min-w-[15rem] px-3 py-3 font-medium">Formule</th>
            <th scope="col" className="w-28 px-3 py-3 text-right font-medium">Tarif de lancement</th>
            <th scope="col" className="w-28 px-3 py-3 text-right font-medium">Tarif plein</th>
            <th scope="col" className="w-20 px-3 py-3 font-medium">Mensualités</th>
            <th scope="col" className="w-28 px-3 py-3 font-medium">Unité</th>
            <th scope="col" className="w-36 px-3 py-3 font-medium">Texte à la place du prix</th>
            <th scope="col" className="w-20 px-3 py-3 font-medium">Visible</th>
            <th scope="col" className="w-36 px-3 py-3 font-medium">Note interne</th>
            <th scope="col" className="w-16 px-3 py-3 font-medium"><span className="sr-only">Historique</span></th>
          </tr>
        </thead>
        {families.map((family) => (
          <tbody key={family.id}>
            <tr className="bg-nude">
              <th scope="colgroup" colSpan={9} className="px-3 py-2 text-left font-display text-base text-ink">
                {family.name}
              </th>
            </tr>
            {family.offers.map((offer) => [
              <tr key={offer.id} className="border-t border-line">
                <th scope="colgroup" colSpan={9} className="px-3 pb-1 pt-3 text-left text-xs font-semibold uppercase tracking-wide text-taupe">
                  {offer.name}
                </th>
              </tr>,
              ...offer.formulas.map((f) => {
                const d = drafts[f.id];
                const muted = !d.visible;
                const note = d.adminNote.trim() !== "";
                return (
                  <tr key={f.id} className={`border-t border-line/60 align-middle ${muted ? "text-taupe opacity-70" : ""} ${changed.has(f.id) ? "bg-rose/10" : ""}`}>
                    <td className="px-1 py-1">
                      <div className="flex items-center gap-2">
                        {text(f.id, "label", `Libellé de ${f.label}`)}
                        {changed.has(f.id) && (
                          <span className="shrink-0 rounded-full bg-rose/30 px-2 py-0.5 text-xs font-medium text-ink">modifié</span>
                        )}
                      </div>
                    </td>
                    <td className="px-1 py-1">
                      <PriceCell id={cellId(f.id, "launchPriceCents")} label={`Tarif de lancement de ${f.label}`} value={d.launchPrice} error={err(f.id, "launchPriceCents")} onChange={(v) => onChange(f.id, "launchPrice", v)} />
                    </td>
                    <td className="px-1 py-1">
                      <PriceCell id={cellId(f.id, "fullPriceCents")} label={`Tarif plein de ${f.label}`} value={d.fullPrice} error={err(f.id, "fullPriceCents")} onChange={(v) => onChange(f.id, "fullPrice", v)} />
                    </td>
                    <td className="px-1 py-1">{text(f.id, "installments", `Mensualités de ${f.label}`, "tabular-nums")}</td>
                    <td className="px-1 py-1">{text(f.id, "unit", `Unité de ${f.label}`)}</td>
                    <td className="px-1 py-1">{text(f.id, "priceText", `Texte à la place du prix de ${f.label}`)}</td>
                    <td className="px-3 py-1">
                      <Switch id={cellId(f.id, "visible")} checked={d.visible} onChange={(v) => onChange(f.id, "visible", v)} label={`${f.label}, visible sur le site`} />
                    </td>
                    <td className="px-1 py-1">
                      <div className="flex items-center gap-1">
                        <StickyNote aria-hidden className={`h-4 w-4 shrink-0 ${note ? "text-terracotta-deep" : "text-transparent"}`} />
                        {text(f.id, "adminNote", `Note interne de ${f.label}`)}
                      </div>
                    </td>
                    <td className="px-1 py-1 text-center">
                      <button type="button" onClick={() => onHistory(f.id)} aria-label={`Historique des prix de ${f.label}`} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-nude">
                        <History aria-hidden className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              }),
            ])}
          </tbody>
        ))}
      </table>
    </div>
  );
}
