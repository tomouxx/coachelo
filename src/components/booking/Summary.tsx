"use client";

import type { ReactNode } from "react";
import { PriceTag } from "@/components/offers/PriceTag";
import { currentPrice } from "@/lib/catalog/pricing";
import type { PricingContext } from "@/lib/catalog/types";
import { formatDay, formatMinutes, type Day } from "@/lib/time/zurich";
import type { Choice } from "./requests";

// Récapitulatif visible à toutes les étapes (specs/04 §5, règle 2).

export interface SummaryProps {
  choice: Choice | null;
  day: Day | null;
  startMin: number | null;
  pricing: PricingContext;
  note: string;
  children?: ReactNode;
}

const EMPTY = "-";

/** Vrai quand chaque ligne du récapitulatif est renseignée. */
export function isSummaryComplete(choice: Choice | null, day: Day | null, startMin: number | null): boolean {
  if (!choice) return false;
  if (choice.formula.bookingMode === "REQUEST") return true;
  return choice.formula.bookingMode === "SLOT" && day !== null && startMin !== null;
}

export function Summary({ choice, day, startMin, pricing, note, children }: SummaryProps) {
  const isRequest = choice?.formula.bookingMode === "REQUEST";
  const duration = choice?.formula.durationMin ?? null;

  return (
    <section aria-labelledby="recapitulatif" className="card p-6 sm:p-8">
      <h2 id="recapitulatif" className="type-h4 text-ink">
        Ton récapitulatif
      </h2>
      <dl className="type-small mt-6 divide-y divide-line">
        <Row label="Formule">
          {choice ? (
            <>
              <span className="block font-medium">{choice.formula.label}</span>
              <span className="block text-ink/80">{choice.offer.name}</span>
            </>
          ) : (
            EMPTY
          )}
        </Row>
        {!isRequest && (
          <>
            <Row label="Date">{day ? formatDay(day, "long") : EMPTY}</Row>
            <Row label="Heure">{startMin !== null ? formatMinutes(startMin) : EMPTY}</Row>
          </>
        )}
        {(!isRequest || duration !== null) && <Row label="Durée">{duration !== null ? `${duration} min` : EMPTY}</Row>}
        <Row label="Prix">
          {choice ? (
            <PriceTag price={currentPrice(choice.formula, pricing)} size="sm" className="flex justify-end text-right" />
          ) : (
            EMPTY
          )}
        </Row>
      </dl>
      {children && <div className="mt-6">{children}</div>}
      {note && <p className="type-small mt-4 text-center text-ink/80">{note}</p>}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-ink/80">{label}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  );
}
