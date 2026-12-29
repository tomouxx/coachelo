import type { CSSProperties } from "react";
import { Backdrop } from "@/components/motion/Backdrop";
import { Parallax } from "@/components/motion/Parallax";
import { SceneMove } from "@/components/motion/SceneMove";
import { ScrollScene } from "@/components/motion/ScrollScene";
import { WordReveal } from "@/components/motion/WordReveal";
import { mediaUrl } from "@/lib/media/store";
import type { Settings } from "@/lib/settings/types";

// Scène 2, manifeste (specs/06 §5) : sur un fond rosé, le logo arrive en deux
// moitiés, la gauche par la gauche de l'écran et la droite par la droite, qui
// pivotent et s'emboîtent derrière la phrase pour ne faire qu'un. La phrase se
// révèle mot à mot, les mots d'accent en couleur. La scène est dans le flux de
// la page.

/** Monogramme du dépôt, quand aucun logo n'est téléversé dans Identité. */
const DEFAULT_LOGO = "/monogramme-transparent.png";

/**
 * Les deux moitiés sont la même image, coupée au milieu par `clip-path`. Posées
 * au même endroit, elles reforment le logo, quel que soit le logo téléversé.
 * Elles se recouvrent d'un pixel pour qu'aucun filet clair n'apparaisse à la
 * coupe, et l'opacité est portée par leur parent pour que ce pixel ne fonce pas.
 */
const HALVES = [
  { side: "gauche", clip: "inset(0 calc(50% - 0.5px) 0 0)", xVw: -54, rotate: [-32, 0] as [number, number] },
  { side: "droite", clip: "inset(0 0 0 calc(50% - 0.5px))", xVw: 54, rotate: [32, 0] as [number, number] },
];

export function ManifestoScene({ s }: { s: Settings }) {
  const text = s["home.manifesto"] ?? "";
  if (!text) return null;
  const logo = mediaUrl(s["brand.logo"]?.trim()) ?? DEFAULT_LOGO;
  const image: CSSProperties = {
    backgroundImage: `url("${logo}")`,
    backgroundSize: "contain",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  };

  return (
    <section id="manifeste" className="relative overflow-hidden bg-nude text-ink">
      <Backdrop tone="warm" />
      <div className="container-site relative grid place-items-center py-20 md:py-24 lg:py-28">
        {/* La progression suit le logo lui-même : les moitiés partent des bords de
            l'écran quand il entre dans la fenêtre et se rejoignent quand il est au centre. */}
        <ScrollScene
          as="div"
          from={0.92}
          to={0.36}
          className="pointer-events-none col-start-1 row-start-1 w-[min(86vw,22rem)] md:w-[clamp(24rem,46vw,36rem)]"
        >
          <Parallax speed={0.05} className="grid aspect-square opacity-30">
            {HALVES.map((half) => (
              <SceneMove key={half.side} xVw={half.xVw} rotate={half.rotate} power={1.7} className="col-start-1 row-start-1">
                <div aria-hidden="true" className="h-full w-full" style={{ ...image, clipPath: half.clip }} />
              </SceneMove>
            ))}
          </Parallax>
        </ScrollScene>

        <ScrollScene as="div" from={0.82} to={0.32} className="relative col-start-1 row-start-1">
          <WordReveal as="h2" text={text} className="type-manifesto mx-auto max-w-[52rem] text-center" />
        </ScrollScene>
      </div>
    </section>
  );
}
