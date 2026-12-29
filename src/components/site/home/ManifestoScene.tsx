import { Backdrop } from "@/components/motion/Backdrop";
import { Parallax } from "@/components/motion/Parallax";
import { SceneMove } from "@/components/motion/SceneMove";
import { ScrollScene } from "@/components/motion/ScrollScene";
import { WordReveal } from "@/components/motion/WordReveal";
import type { Settings } from "@/lib/settings/types";
import { settingPhoto } from "../photos";
import { SiteImage } from "../SiteImage";

// Scène 2, manifeste (specs/06 §5) : sur un fond rosé, deux photos arrivent
// des deux côtés de l'écran et se posent de part et d'autre de la phrase, qui
// se révèle mot à mot, les mots d'accent en couleur. La scène est dans le flux
// de la page : elle a la hauteur de son contenu.

const PHOTO = "aspect-[3/4] w-full rounded-card object-cover shadow-card";

export function ManifestoScene({ s }: { s: Settings }) {
  const text = s["home.manifesto"] ?? "";
  if (!text) return null;
  return (
    <section id="manifeste" className="relative overflow-hidden bg-nude text-ink">
      <Backdrop tone="warm" />
      <ScrollScene
        as="div"
        from={1}
        to={0.3}
        className="relative grid grid-cols-2 items-center gap-x-4 gap-y-10 px-4 py-16 sm:px-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,2.2fr)_minmax(0,1.1fr)] md:gap-x-10 md:py-24 lg:gap-x-16 lg:py-28"
      >
        <Parallax speed={0.07} className="col-start-1 row-start-1 md:-ml-[5vw] md:-mt-10">
          <SceneMove x={-130} rotate={[-14, -4]} range={[0, 0.85]}>
            <SiteImage
              mediaId={s["home.manifesto.imageLeft"]}
              fallback="scene-light"
              photo={settingPhoto("home.manifesto.imageLeft")}
              className={PHOTO}
            />
          </SceneMove>
        </Parallax>

        <ScrollScene
          as="div"
          from={0.82}
          to={0.3}
          className="col-span-2 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1"
        >
          <WordReveal as="h2" text={text} className="type-manifesto mx-auto max-w-[46rem] text-center" />
        </ScrollScene>

        <Parallax speed={-0.07} className="col-start-2 row-start-1 mt-8 md:col-start-3 md:-mr-[5vw] md:mt-16">
          <SceneMove x={130} rotate={[14, 4]} range={[0.1, 0.95]}>
            <SiteImage
              mediaId={s["home.manifesto.imageRight"]}
              fallback="scene-light"
              photo={settingPhoto("home.manifesto.imageRight")}
              className={PHOTO}
            />
          </SceneMove>
        </Parallax>
      </ScrollScene>
    </section>
  );
}
