import { Check } from "lucide-react";
import Link from "next/link";
import { currentPrice } from "@/lib/catalog/pricing";
import type { OfferView, PricingContext } from "@/lib/catalog/types";
import { formulaHref, type PlaceLabels } from "./actions";
import { FormulaTable } from "./FormulaTable";
import { PriceTag } from "./PriceTag";

// Carte d'une offre : un seul prix en grand, celui de la formule mise en
// avant, puis le détail repliable (specs/03 §3, RA-01 à RA-04).

export interface OfferCardProps {
  offer: OfferView;
  pricing: PricingContext;
  places: PlaceLabels;
  className?: string;
}

export function OfferCard({ offer, pricing, places, className }: OfferCardProps) {
  const featured = offer.featuredFormula;
  const placeNames = offer.places.map((p) => places[p]).filter(Boolean);

  return (
    <article id={offer.slug} className={`card flex scroll-mt-40 flex-col gap-6 bg-ivory p-6 text-ink sm:p-8 ${className ?? ""}`}>
      <header className="space-y-3">
        {offer.tag && (
          <p className="type-label inline-flex rounded-full bg-rose px-3 py-1 text-ink">{offer.tag}</p>
        )}
        <h3 className="type-card-title">{offer.name}</h3>
        {offer.format && <p className="text-ink/80">{offer.format}</p>}
        {placeNames.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Lieux">
            {placeNames.map((name) => (
              <li key={name} className="type-small rounded-full border border-line px-3 py-1">
                {name}
              </li>
            ))}
          </ul>
        )}
      </header>

      {featured && (
        <div className="space-y-1">
          <PriceTag price={currentPrice(featured, pricing)} />
          <p className="type-small text-ink/80">
            {featured.detail ? `${featured.label} · ${featured.detail}` : featured.label}
          </p>
        </div>
      )}

      {offer.includes.length > 0 && (
        <ul className="space-y-3">
          {offer.includes.map((line) => (
            <li key={line} className="flex gap-3">
              <Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-terracotta-deep" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto space-y-4">
        {featured && (
          <Link href={formulaHref(featured)} className="btn-primary w-full">
            {featured.bookingMode === "NONE" ? "Me contacter" : "Réserver cette formule"}
          </Link>
        )}
        <FormulaTable formulas={offer.formulas} pricing={pricing} collapsible />
      </div>
    </article>
  );
}
