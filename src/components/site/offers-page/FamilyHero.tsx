import Link from "next/link";
import { Parallax } from "@/components/motion/Parallax";
import { PinnedScene } from "@/components/motion/PinnedScene";
import { familyPhoto } from "@/components/site/photos";
import { SiteImage } from "@/components/site/SiteImage";
import type { FamilyView } from "@/lib/catalog/types";

// Hero du détail d'une famille (specs/06 §6.2 bloc 1) : scène épinglée de
// 150 vh, photo zoomée sous un voile ink, fil d'Ariane, nom et accroche.

const HERO_ZOOM = { from: 1.15, to: 1, overVh: 0.8 };

export function FamilyHero({ family }: { family: FamilyView }) {
  return (
    <PinnedScene heightVh={150} className="-mt-[72px] bg-ink text-ivory">
      <div className="relative flex h-full min-h-[70vh] items-end overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0">
          <Parallax zoom={HERO_ZOOM} className="h-full w-full">
            <SiteImage mediaId={family.imageId} fallback="scene-dark" photo={familyPhoto(family.slug)} alt="" priority className="h-full w-full object-cover" />
          </Parallax>
          <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/70 to-ink/60" />
        </div>

        <div className="container-site relative space-y-6 pb-16 pt-32 sm:pb-24">
          <nav aria-label="Fil d'Ariane">
            <ol className="type-small flex flex-wrap gap-2 text-ivory/80">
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
          {family.tagline && <p className="type-body-lg max-w-2xl text-ivory/80">{family.tagline}</p>}
        </div>
      </div>
    </PinnedScene>
  );
}
