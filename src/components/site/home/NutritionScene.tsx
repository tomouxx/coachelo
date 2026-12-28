import Link from "next/link";
import { Parallax } from "@/components/motion/Parallax";
import { PinnedScene } from "@/components/motion/PinnedScene";
import type { Settings } from "@/lib/settings/types";
import { SiteImage } from "../SiteImage";
import { steps } from "./content";
import { NutritionSteps } from "./NutritionSteps";
import { Eyebrow, PIN_FIT, PIN_SCREEN } from "./parts";

// Scène 5, méthode nutrition (specs/06 §5, règle 4) : photo de fond en
// parallaxe, trois étapes qui s'allument tour à tour, lien vers les formules
// nutrition.

export function NutritionScene({ s }: { s: Settings }) {
  return (
    <PinnedScene heightVh={175} id="methode" className={`bg-ink text-ivory ${PIN_FIT}`}>
      <div className={`relative flex items-center overflow-hidden ${PIN_SCREEN}`}>
        <div className="absolute inset-x-0 -top-[10%] h-[120%]" aria-hidden="true">
          <Parallax speed={0.15} className="h-full w-full">
            <SiteImage
              mediaId={s["home.nutrition.image"]}
              fallback="scene-dark"
              photo="nutrition"
              alt=""
              className="h-full w-full object-cover opacity-30"
            />
          </Parallax>
        </div>
        <div className="container-site relative py-12 md:py-20 lg:py-28">
          <Eyebrow tone="dark">{s["home.nutrition.eyebrow"]}</Eyebrow>
          <h2 className="type-h2 mt-4 max-w-3xl">{s["home.nutrition.title"]}</h2>
          <div className="mt-6 md:mt-10 lg:mt-14">
            <NutritionSteps steps={steps(s, "home.nutrition", 3)} />
          </div>
          <Link href="/offres/nutrition" className="btn-secondary-dark mt-6 md:mt-10">
            Voir les formules nutrition
          </Link>
        </div>
      </div>
    </PinnedScene>
  );
}
