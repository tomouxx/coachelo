import Link from "next/link";
import { Parallax } from "@/components/motion/Parallax";
import { SceneDrift } from "@/components/motion/SceneDrift";
import { ScrollScene } from "@/components/motion/ScrollScene";
import { familyPhoto } from "@/components/site/photos";
import { SiteImage } from "@/components/site/SiteImage";
import type { FamilyView } from "@/lib/catalog/types";

// Hero du détail d'une famille (specs/06 §6.2 bloc 1) : photo sous un voile
// ink, qui dézoome et défile moins vite que la page, fil d'Ariane, nom et
// accroche centrés dans le bloc, qui s'effacent à mesure que le bloc quitte l'écran. Rien n'est collé.

const HERO_ZOOM = { from: 1.15, to: 1, overVh: 0.8 };

export function FamilyHero({ family }: { family: FamilyView }) {
  return (
    <ScrollScene from={0} to={-0.7} className="-mt-[72px] bg-ink text-ivory">
      <div className="relative flex min-h-[82svh] items-center overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0">
          <Parallax speed={-0.25} zoom={HERO_ZOOM} className="h-full w-full">
            <SiteImage mediaId={family.imageId} fallback="scene-dark" photo={familyPhoto(family.slug)} alt="" priority className="h-full w-full object-cover" />
          </Parallax>
          <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/65 to-ink/70" />
        </div>

        <SceneDrift className="container-site relative space-y-6 pb-16 pt-[calc(72px+4rem)] text-center">
          <nav aria-label="Fil d'Ariane">
            <ol className="type-small flex flex-wrap justify-center gap-2 text-ivory/80">
              <li>
                <Link href="/offres" className="underline-offset-4 hover:text-rose-light hover:underline">
                  Offres
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-ivory">
                {family.name}
              </li>
            </ol>
          </nav>
          <h1 className="type-display">{family.name}</h1>
          {family.tagline && <p className="type-body-lg mx-auto max-w-2xl text-ivory/80">{family.tagline}</p>}
        </SceneDrift>
      </div>
    </ScrollScene>
  );
}
