import Link from "next/link";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import type { Settings } from "@/lib/settings/types";
import { settingPhoto } from "../photos";
import { SiteImage } from "../SiteImage";
import { AccentTitle } from "../AccentTitle";

// Scène 10, appel final (specs/06 §5) : photo plein cadre en parallaxe,
// titre au jeton display (en <h2>, le seul <h1> étant celui de l'ouverture).

export function FinalCtaScene({ s }: { s: Settings }) {
  return (
    <section id="reserver" className="relative overflow-hidden bg-ink text-ivory">
      <div className="absolute inset-x-0 -top-[10%] h-[120%]" aria-hidden="true">
        <Parallax speed={0.12} className="h-full w-full">
          <SiteImage
            mediaId={s["home.cta.image"]}
            fallback="scene-dark"
            photo={settingPhoto("home.cta.image")}
            alt=""
            className="h-full w-full object-cover opacity-[0.45]"
          />
        </Parallax>
      </div>
      <div className="container-site relative flex min-h-[80vh] flex-col items-center justify-center py-32 text-center">
        <RevealBlock>
          <h2 className="type-display accent-on-dark max-w-5xl">
            <AccentTitle title={s["home.cta.title"] ?? ""} accent={s["home.cta.titleAccent"] ?? ""} />
          </h2>
        </RevealBlock>
        <RevealBlock start={0.84} className="mt-12">
          <div className="flex flex-wrap justify-center gap-4">
          <Link href="/reservation" className="btn-primary">
            Réserver une séance
          </Link>
          <Link href="/contact" className="btn-secondary-dark">
              Me contacter
            </Link>
          </div>
        </RevealBlock>
      </div>
    </section>
  );
}
