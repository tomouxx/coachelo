import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock, type RevealFrom } from "@/components/motion/RevealBlock";
import type { Settings } from "@/lib/settings/types";
import { settingPhoto } from "../photos";
import { SiteImage } from "../SiteImage";
import { stepNumber } from "./content";
import { Eyebrow } from "./parts";

// Scène 3, trois lieux (specs/06 §5, règle 1) : les trois lieux des réglages
// places.*, aucun autre. Trois grandes cartes photo côte à côte, qui arrivent
// de la gauche, du bas et de la droite, puis glissent à des vitesses
// différentes. La scène est dans le flux de la page.

const PLACES = [
  { label: "places.gym", text: "home.places.gymText", image: "home.places.gymImage" },
  { label: "places.outdoor", text: "home.places.outdoorText", image: "home.places.outdoorImage" },
  { label: "places.online", text: "home.places.onlineText", image: "home.places.onlineImage" },
] as const;

const ENTRY: { from: RevealFrom; speed: number; shift: string }[] = [
  { from: "left", speed: 0.05, shift: "" },
  { from: "bottom", speed: -0.04, shift: "md:mt-14" },
  { from: "right", speed: 0.05, shift: "" },
];

/** Distance d'entrée des cartes latérales, en px. */
const ENTRY_PX = 160;

export function PlacesScene({ s }: { s: Settings }) {
  return (
    <section id="lieux" className="overflow-hidden bg-ivory pb-16 pt-20 text-ink lg:pb-20 lg:pt-28">
      <div className="container-site">
        <RevealBlock as="header" from="left" className="max-w-3xl">
          <Eyebrow>{s["home.places.eyebrow"]}</Eyebrow>
          <h2 className="type-h2 mt-4">{s["home.places.title"]}</h2>
        </RevealBlock>

        <ol className="mt-10 grid gap-5 md:grid-cols-3 lg:mt-14 lg:gap-8">
          {PLACES.map((p, i) => (
            <li key={p.label} className={ENTRY[i].shift}>
              <RevealBlock from={ENTRY[i].from} distance={ENTRY_PX} start={0.96 - i * 0.04}>
                <Parallax speed={ENTRY[i].speed}>
                  <article className="relative overflow-hidden rounded-card bg-ink text-ivory shadow-card">
                    <SiteImage
                      mediaId={s[p.image]}
                      fallback="scene-dark"
                      photo={settingPhoto(p.image)}
                      className="aspect-[4/3] w-full object-cover md:aspect-[3/4] lg:aspect-[2/3]"
                    />
                    <p className="type-label absolute left-5 top-5 rounded-full bg-ink/70 px-3 py-1 text-rose-light sm:left-6 sm:top-6">
                      {stepNumber(i)}
                    </p>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 via-ink/75 to-transparent p-5 pt-16 sm:p-6 sm:pt-20">
                      <h3 className="type-h4">{s[p.label]}</h3>
                      {s[p.text] && <p className="type-small mt-2 text-ivory/90">{s[p.text]}</p>}
                    </div>
                  </article>
                </Parallax>
              </RevealBlock>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
