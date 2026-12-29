import Link from "next/link";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import { ScrollScene } from "@/components/motion/ScrollScene";
import type { Settings } from "@/lib/settings/types";
import { settingPhoto } from "../photos";
import { SiteImage } from "../SiteImage";
import { steps } from "./content";
import { NutritionSteps } from "./NutritionSteps";
import { Eyebrow } from "./parts";

// Scène 5, méthode nutrition (specs/06 §5, règle 4) : photo de fond en
// parallaxe, titre qui arrive de la gauche, trois étapes qui s'allument tour à
// tour pendant que la scène traverse l'écran, lien vers les formules nutrition.

export function NutritionScene({ s }: { s: Settings }) {
  return (
    <section id="methode" className="relative overflow-hidden bg-ink text-ivory">
      <div className="relative">
        <div className="absolute inset-x-0 -top-[10%] h-[120%]" aria-hidden="true">
          <Parallax speed={0.15} className="h-full w-full">
            <SiteImage
              mediaId={s["home.nutrition.image"]}
              fallback="scene-dark"
              photo={settingPhoto("home.nutrition.image")}
              alt=""
              className="h-full w-full object-cover opacity-30"
            />
          </Parallax>
        </div>
        <div className="container-site relative py-20 lg:py-32">
          <RevealBlock as="header" from="left">
            <Eyebrow tone="dark">{s["home.nutrition.eyebrow"]}</Eyebrow>
            <h2 className="type-h2 mt-4 max-w-3xl">{s["home.nutrition.title"]}</h2>
          </RevealBlock>
          <ScrollScene as="div" from={0.8} to={0.3} className="mt-8 md:mt-12 lg:mt-16">
            <NutritionSteps steps={steps(s, "home.nutrition", 3)} />
          </ScrollScene>
          <RevealBlock className="mt-8 md:mt-12">
            <Link href="/offres/nutrition" className="btn-secondary-dark">
              Voir les formules nutrition
            </Link>
          </RevealBlock>
        </div>
      </div>
    </section>
  );
}
