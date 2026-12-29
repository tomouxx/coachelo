import Link from "next/link";
import { Parallax } from "@/components/motion/Parallax";
import { SceneDrift } from "@/components/motion/SceneDrift";
import { ScrollScene } from "@/components/motion/ScrollScene";
import type { Settings } from "@/lib/settings/types";
import { settingPhoto } from "../photos";
import { SiteImage } from "../SiteImage";
import { AccentTitle } from "../AccentTitle";
import { Eyebrow } from "./parts";

// Scène 1, ouverture (specs/06 §5) : photo plein cadre qui dézoome et défile
// moins vite que la page, texte en contre-mouvement qui s'élève et s'efface à
// mesure que la scène quitte l'écran. Rien n'est collé : la page défile dès le
// premier pixel. Seul <h1> de la page. Le second bouton mène à la réservation
// de l'appel découverte (specs/06 §1, règle 4). La scène remonte sous
// l'en-tête (72 px).

const HERO_ZOOM = { from: 1.15, to: 1, overVh: 0.8 };

export function HeroScene({ s, discoveryHref }: { s: Settings; discoveryHref: string }) {
  return (
    <ScrollScene id="accueil" from={0} to={-0.75} className="-mt-[72px] bg-ink text-ivory">
      <div className="relative flex min-h-svh items-center overflow-hidden pt-[72px]">
        <div className="absolute inset-0" aria-hidden="true">
          <Parallax speed={-0.25} zoom={HERO_ZOOM} className="h-full w-full">
            <SiteImage
              mediaId={s["home.hero.image"]}
              fallback="scene-dark"
              photo={settingPhoto("home.hero.image")}
              alt=""
              priority
              className="h-full w-full object-cover opacity-60"
            />
          </Parallax>
          <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/55 to-ink/85" />
        </div>

        <Parallax speed={-0.12} className="container-site relative py-16 text-center md:py-24">
          <SceneDrift>
            <Eyebrow tone="dark">{s["home.hero.eyebrow"]}</Eyebrow>
            <h1 className="type-display accent-on-dark mx-auto mt-4 max-w-5xl md:mt-6">
              <AccentTitle title={s["home.hero.title"] ?? ""} accent={s["home.hero.titleAccent"] ?? ""} emphasis />
            </h1>
            {s["home.hero.subtitle"] && (
              <p className="type-body-lg mx-auto mt-4 max-w-2xl md:mt-6 text-ivory/90">{s["home.hero.subtitle"]}</p>
            )}
            <div className="mt-8 flex flex-wrap justify-center gap-3 md:mt-10 md:gap-4">
              <Link href="/reservation" className="btn-primary">
                {s["home.hero.ctaPrimary"]}
              </Link>
              <Link href={discoveryHref} className="btn-secondary-dark">
                {s["home.hero.ctaSecondary"]}
              </Link>
            </div>
            {s["brand.credential"] && (
              <p className="type-label mt-8 text-ivory/80 md:mt-10">{s["brand.credential"]}</p>
            )}
          </SceneDrift>
        </Parallax>
      </div>
    </ScrollScene>
  );
}
