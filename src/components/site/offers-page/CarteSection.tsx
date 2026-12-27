import { FormulaTable } from "@/components/offers/FormulaTable";
import type { FamilyView, PricingContext } from "@/lib/catalog/types";

// Liste à la carte de /offres (specs/06 §6.1 bloc 4, specs/03 §3 RA-07) :
// une ligne par formule de chaque offre des familles CARTE, sans carte ni
// prix en grand.

export interface CarteSectionProps {
  title: string;
  text: string;
  families: FamilyView[];
  pricing: PricingContext;
}

export function CarteSection({ title, text, families, pricing }: CarteSectionProps) {
  const formulas = families.flatMap((family) => family.offers.flatMap((offer) => offer.formulas));
  if (formulas.length === 0) return null;

  return (
    <section id="a-la-carte" aria-labelledby="a-la-carte-titre" className="scroll-mt-36 bg-ivory py-20 sm:py-28">
      <div className="container-site grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <header className="space-y-4">
          <h2 id="a-la-carte-titre" className="type-h2">
            {title}
          </h2>
          {text && <p className="type-body-lg text-long text-taupe">{text}</p>}
        </header>
        <FormulaTable formulas={formulas} pricing={pricing} className="card bg-nude px-6 py-2 sm:px-8" />
      </div>
    </section>
  );
}
