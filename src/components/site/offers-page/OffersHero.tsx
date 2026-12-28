import { Backdrop } from "@/components/motion/Backdrop";
import { Parallax } from "@/components/motion/Parallax";
import { AccentTitle } from "../AccentTitle";

// Hero court de /offres sur fond ivoire (specs/06 §6.1 bloc 1, réglages offers.hero.*) :
// halos en parallaxe derrière le texte, qui glisse en contre-mouvement.

export interface OffersHeroProps {
  eyebrow: string;
  title: string;
  titleAccent: string;
  subtitle: string;
}

export function OffersHero({ eyebrow, title, titleAccent, subtitle }: OffersHeroProps) {
  return (
    <section className="relative overflow-hidden bg-ivory pb-16 pt-20 sm:pb-20 sm:pt-28">
      <Backdrop />
      <Parallax speed={-0.1} className="container-site relative flex flex-col items-center gap-6 text-center">
        {eyebrow && <p className="type-label text-terracotta-deep">{eyebrow}</p>}
        <h1 className="type-display accent-on-light">
          <AccentTitle title={title} accent={titleAccent} />
        </h1>
        {subtitle && <p className="type-body-lg max-w-2xl text-taupe">{subtitle}</p>}
      </Parallax>
    </section>
  );
}
