import Link from "next/link";
import { RevealBlock } from "@/components/motion/RevealBlock";
import type { FamilyAccent } from "@/lib/catalog/types";
import type { Settings } from "@/lib/settings/types";
import type { FamilyCard } from "./content";

// Scène 4, offres (specs/06 §5, règle 2) : une carte par famille, aux couleurs
// de l'accent de la famille (specs/06 §3.3). Les cartes arrivent tour à tour
// de la gauche et de la droite.

/** Distance d'entrée des cartes, en px. */
const ENTRY_PX = 140;

const ACCENTS: Record<FamilyAccent, { card: string; label: string; muted: string; price: string; button: string }> = {
  dark: {
    card: "family-dark",
    label: "text-rose-light",
    muted: "text-ivory/80",
    price: "text-rose-light",
    button: "btn-primary",
  },
  sage: {
    card: "family-sage",
    label: "text-ink",
    muted: "text-ink",
    price: "text-ink",
    button: "btn bg-ink text-ivory hover:bg-ink/90",
  },
  rose: {
    card: "family-rose",
    label: "text-ink",
    muted: "text-ink",
    price: "text-ink",
    button: "btn bg-ivory text-ink hover:bg-nude",
  },
};

export function FamiliesScene({ s, families }: { s: Settings; families: FamilyCard[] }) {
  if (families.length === 0) return null;
  return (
    <section id="offres" className="overflow-hidden bg-ivory py-20 text-ink lg:py-24">
      <div className="container-site">
        <RevealBlock as="header" className="mb-12 text-center lg:mb-16">
          {s["home.offers.eyebrow"] && (
            <p className="type-label text-terracotta-deep">{s["home.offers.eyebrow"]}</p>
          )}
          <h2 className="type-h2 mt-4">{s["home.offers.title"]}</h2>
        </RevealBlock>
        <div className="mx-auto flex max-w-5xl flex-col gap-6 lg:gap-8">
          {families.map((f, i) => {
            const a = ACCENTS[f.accent];
            return (
              <RevealBlock key={f.slug} from={i % 2 === 0 ? "left" : "right"} distance={ENTRY_PX}>
              <article
                className={`${a.card} flex flex-col gap-8 rounded-card p-8 shadow-card sm:p-12 md:flex-row md:items-center md:justify-between`}
              >
                <div className="max-w-xl">
                  <p className={`type-label ${a.label}`}>{f.offerCount}</p>
                  <h3 className="type-h3 mt-3">{f.name}</h3>
                  {f.tagline && <p className={`mt-3 ${a.muted}`}>{f.tagline}</p>}
                </div>
                <div className="flex flex-col items-start gap-4 md:items-end">
                  {f.entryPrice && <p className={`font-display text-2xl ${a.price}`}>{f.entryPrice}</p>}
                  <Link href={`/offres/${f.slug}`} className={a.button}>
                    Voir les formules
                    <span className="sr-only"> {f.name}</span>
                  </Link>
                </div>
              </article>
              </RevealBlock>
            );
          })}
        </div>
      </div>
    </section>
  );
}
