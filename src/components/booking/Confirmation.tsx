"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { BookingResponse } from "@/lib/booking/schema";
import { formatDay, formatMinutes } from "@/lib/time/zurich";

// Écran qui remplace le parcours après un 201 (specs/04 §5, règle 7).

export interface ConfirmationProps {
  booking: BookingResponse;
  title: string;
  text: string;
}

const KIND_MESSAGE = {
  SLOT: "Élodie confirme ton rendez-vous par e-mail.",
  REQUEST: "Élodie te répond par e-mail pour convenir de la suite.",
} as const;

export function Confirmation({ booking, title, text }: ConfirmationProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const { summary } = booking;

  return (
    <section className="card mx-auto max-w-2xl p-8 text-center sm:p-12">
      <h2 ref={heading} tabIndex={-1} className="type-h3 text-ink focus:outline-none">
        {title}
      </h2>
      <p role="status" className="type-body-lg mt-4 text-ink">{KIND_MESSAGE[booking.kind]}</p>
      {text && <p className="type-body mt-2 text-ink/80">{text}</p>}

      {summary.formulaLabel && (
        <dl className="type-small mx-auto mt-8 max-w-sm space-y-2 text-left text-ink">
          <div className="flex justify-between gap-4">
            <dt className="text-ink/80">Formule</dt>
            <dd className="text-right">
              {summary.formulaLabel}, {summary.offerName}
            </dd>
          </div>
          {summary.day && (
            <div className="flex justify-between gap-4">
              <dt className="text-ink/80">Date</dt>
              <dd className="text-right">
                {formatDay(summary.day, "long")}
                {summary.startMin !== null && ` à ${formatMinutes(summary.startMin)}`}
              </dd>
            </div>
          )}
          {summary.priceText && (
            <div className="flex justify-between gap-4">
              <dt className="text-ink/80">Prix</dt>
              <dd className="text-right">{summary.priceText}</dd>
            </div>
          )}
        </dl>
      )}

      <Link href="/" className="btn-secondary-light mt-10">
        Retour à l&apos;accueil
      </Link>
    </section>
  );
}
