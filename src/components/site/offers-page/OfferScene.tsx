import { Check } from "lucide-react";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import type { PlaceLabels } from "@/components/offers/actions";
import { FormulaTable } from "@/components/offers/FormulaTable";
import { PriceTag } from "@/components/offers/PriceTag";
import { SiteImage } from "@/components/site/SiteImage";
import { currentPrice } from "@/lib/catalog/pricing";
import type { OfferView, PricingContext } from "@/lib/catalog/types";
import { RichText } from "@/lib/richtext/render";

// Scène d'une offre sur le détail d'une famille (specs/06 §6.2 bloc 3) :
// photo en parallaxe, alternée à gauche puis à droite, et toutes les
// formules visibles. L'ancre de la scène est le slug de l'offre (specs/03 §7.3).

export interface OfferSceneProps {
  offer: OfferView;
  index: number;
  pricing: PricingContext;
  places: PlaceLabels;
}

export function OfferScene({ offer, index, pricing, places }: OfferSceneProps) {
  const featured = offer.featuredFormula;
  const placeNames = offer.places.map((p) => places[p]).filter(Boolean);
  const photoRight = index % 2 === 1;

  return (
    <section
      id={offer.slug}
      aria-labelledby={`${offer.slug}-titre`}
      className={`scroll-mt-36 py-20 sm:py-28 ${photoRight ? "bg-nude" : "bg-ivory"}`}
    >
      <div className="container-site grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
        <RevealBlock from={photoRight ? "right" : "left"} className={photoRight ? "lg:order-2" : ""}>
          <div className="overflow-hidden rounded-card">
            <Parallax speed={0.08}>
              <SiteImage mediaId={offer.imageId} fallback="scene-light" className="aspect-[4/5] w-full object-cover" />
            </Parallax>
          </div>
        </RevealBlock>

        <RevealBlock from={photoRight ? "left" : "right"} innerClassName="space-y-6">
          <header className="space-y-3">
            {offer.tag && <p className="type-label inline-flex rounded-full bg-rose px-3 py-1 text-ink">{offer.tag}</p>}
            <h2 id={`${offer.slug}-titre`} className="type-h2">
              {offer.name}
            </h2>
            {offer.format && <p className="type-body-lg text-ink/80">{offer.format}</p>}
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

          {offer.audience && (
            <p className="text-long">
              <span className="font-medium text-terracotta-deep">Pour qui ? </span>
              {offer.audience}
            </p>
          )}

          {placeNames.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Lieux">
              {placeNames.map((name) => (
                <li key={name} className="type-small rounded-full border border-ink/30 px-3 py-1">
                  {name}
                </li>
              ))}
            </ul>
          )}

          {offer.description && (
            <RichText doc={offer.description} className="text-long space-y-4" />
          )}

          <FormulaTable formulas={offer.formulas} pricing={pricing} actions="book" className="border-t border-line pt-2" />
        </RevealBlock>
      </div>
    </section>
  );
}
