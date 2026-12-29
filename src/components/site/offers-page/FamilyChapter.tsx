import Link from "next/link";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import type { PlaceLabels } from "@/components/offers/actions";
import { OfferCard } from "@/components/offers/OfferCard";
import { SiteImage } from "@/components/site/SiteImage";
import { entryPriceLabel } from "@/lib/catalog/pricing";
import type { FamilyAccent, FamilyView, PricingContext } from "@/lib/catalog/types";
import { familyHref } from "./model";

// Chapitre d'une famille sur /offres (specs/06 §6.1 bloc 3) : aplat de
// l'accent, nom, accroche, prix d'appel, note de lancement, cartes d'offres et
// lien vers le détail. Une photo de fond en parallaxe s'y ajoute seulement si
// la famille en a une téléversée : sans elle, le bloc reste en couleur unie.

const TONE: Record<FamilyAccent, { photo: string; muted: string; link: string }> = {
  dark: { photo: "opacity-30", muted: "text-ivory/80", link: "btn-secondary-dark" },
  sage: { photo: "opacity-20", muted: "text-ink", link: "btn-secondary-light" },
  rose: { photo: "opacity-20", muted: "text-ink", link: "btn-secondary-light" },
};

export interface FamilyChapterProps {
  family: FamilyView;
  pricing: PricingContext;
  places: PlaceLabels;
  launchNote: string | null;
}

export function FamilyChapter({ family, pricing, places, launchNote }: FamilyChapterProps) {
  const tone = TONE[family.accent];
  const entry = entryPriceLabel(family, pricing);

  return (
    <section
      id={family.slug}
      aria-labelledby={`${family.slug}-titre`}
      className={`family-${family.accent} relative scroll-mt-36 overflow-hidden py-20 sm:py-28`}
    >
      {family.imageId && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-[10%] h-[120%]">
          <Parallax speed={0.12} className="h-full w-full">
            <SiteImage mediaId={family.imageId} fallback="scene-dark" alt="" className={`h-full w-full object-cover ${tone.photo}`} />
          </Parallax>
        </div>
      )}

      <div className="container-site relative space-y-12">
        <RevealBlock as="header" from="left" className="max-w-3xl" innerClassName="space-y-4">
          <h2 id={`${family.slug}-titre`} className="type-h2">
            {family.name}
          </h2>
          {family.tagline && <p className={`type-body-lg ${tone.muted}`}>{family.tagline}</p>}
          {entry && <p className="type-label">{entry}</p>}
          {launchNote && <p className={`type-small ${tone.muted}`}>{launchNote}</p>}
        </RevealBlock>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {family.offers.map((offer, i) => (
            <RevealBlock key={offer.id} start={0.94 - (i % 3) * 0.05} className="h-full" innerClassName="h-full">
              <OfferCard offer={offer} pricing={pricing} places={places} />
            </RevealBlock>
          ))}
        </div>

        <p>
          <Link href={familyHref(family.slug)} className={tone.link}>
            Tout le détail<span className="sr-only"> : {family.name}</span>
          </Link>
        </p>
      </div>
    </section>
  );
}
