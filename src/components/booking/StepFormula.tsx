"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { PriceTag } from "@/components/offers/PriceTag";
import { currentPrice } from "@/lib/catalog/pricing";
import type { FamilyView, FormulaView, PricingContext } from "@/lib/catalog/types";
import { isFreePrice, offerChoices, othersLabel } from "./views";

// Étape Formule (specs/04 §5) : onglets par famille, formules groupées par
// offre. Chaque offre montre d'abord sa formule offerte, s'il y en a une, et
// celle mise en avant dans le back-office, puis replie les autres : quelques
// choix à lire au lieu de onze.

export interface StepFormulaProps {
  families: FamilyView[];
  pricing: PricingContext;
  selectedId: string | null;
  onSelect: (formulaId: string) => void;
}

const MODE_NOTE = { SLOT: "Sur rendez-vous", REQUEST: "Sur demande", NONE: "" } as const;

function FormulaOption({
  formula,
  pricing,
  checked,
  onSelect,
}: {
  formula: FormulaView;
  pricing: PricingContext;
  checked: boolean;
  onSelect: (formulaId: string) => void;
}) {
  return (
    <label
      className={`block cursor-pointer rounded-field border bg-ivory p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-terracotta-deep ${
        checked ? "border-rose ring-1 ring-rose" : "border-line hover:border-rose"
      }`}
    >
      <input type="radio" name="formula" value={formula.id} checked={checked} onChange={() => onSelect(formula.id)} className="sr-only" />
      <span className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <span className="font-medium text-ink">{formula.label}</span>
        <span className="type-small text-ink/80">{MODE_NOTE[formula.bookingMode]}</span>
      </span>
      {formula.detail && <span className="type-small mt-1 block text-ink/80">{formula.detail}</span>}
      <PriceTag price={currentPrice(formula, pricing)} size="sm" showLaunchNote={false} className="mt-2" />
    </label>
  );
}

export function StepFormula({ families, pricing, selectedId, onSelect }: StepFormulaProps) {
  const initial = Math.max(
    0,
    families.findIndex((f) => f.offers.some((o) => o.formulas.some((x) => x.id === selectedId))),
  );
  const [active, setActive] = useState(initial);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const family = families[active] ?? families[0];

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
    let target: number | null = null;
    if (event.key in moves) target = (active + moves[event.key] + families.length) % families.length;
    if (event.key === "Home") target = 0;
    if (event.key === "End") target = families.length - 1;
    if (target === null) return;
    event.preventDefault();
    setActive(target);
    tabs.current[target]?.focus();
  }

  if (!family) {
    return <p className="type-body text-ink">Aucune formule ne se réserve en ligne pour le moment.</p>;
  }

  return (
    <div>
      <div role="tablist" aria-label="Familles d'offres" className="mb-6 flex flex-wrap gap-2">
        {families.map((f, i) => (
          <button
            key={f.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`famille-${f.slug}`}
            aria-selected={i === active}
            aria-controls="formules-famille"
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={onTabKey}
            className={`min-h-11 rounded-full px-4 text-sm transition-colors ${
              i === active ? "bg-ink text-ivory" : "bg-nude text-ink hover:bg-line"
            }`}
          >
            {f.name}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="formules-famille" aria-labelledby={`famille-${family.slug}`} className="space-y-6">
        {family.offers.map((offer) => {
          const choices = offerChoices(offer, (f) => isFreePrice(currentPrice(f, pricing)));
          if (!choices) return null;
          // Une formule repliée déjà choisie (par un lien, ou avant de replier) reste visible.
          const open = expanded.has(offer.id) || choices.others.some((f) => f.id === selectedId);
          const othersId = `autres-formules-${offer.id}`;
          return (
            <fieldset key={offer.id}>
              <legend className="type-label mb-3 text-terracotta-deep">{offer.name}</legend>
              <div className="space-y-3">
                {choices.shown.map((formula) => (
                  <FormulaOption key={formula.id} formula={formula} pricing={pricing} checked={formula.id === selectedId} onSelect={onSelect} />
                ))}
                {choices.others.length > 0 && (
                  <>
                    <div id={othersId} hidden={!open} className="space-y-3">
                      {choices.others.map((formula) => (
                        <FormulaOption key={formula.id} formula={formula} pricing={pricing} checked={formula.id === selectedId} onSelect={onSelect} />
                      ))}
                    </div>
                    {!open && (
                      <button
                        type="button"
                        aria-expanded={false}
                        aria-controls={othersId}
                        onClick={() => setExpanded((set) => new Set(set).add(offer.id))}
                        className="type-small inline-flex min-h-11 items-center text-terracotta-deep underline underline-offset-4"
                      >
                        {othersLabel(choices.others.length)}
                      </button>
                    )}
                  </>
                )}
              </div>
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
