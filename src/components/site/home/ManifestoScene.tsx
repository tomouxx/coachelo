import { Backdrop } from "@/components/motion/Backdrop";
import { PinnedScene } from "@/components/motion/PinnedScene";
import { WordReveal } from "@/components/motion/WordReveal";
import { PIN_FIT, PIN_SCREEN } from "./parts";

// Scène 2, manifeste (specs/06 §5) : une phrase révélée mot à mot. Le texte
// grandit avec la largeur de la fenêtre pour occuper l'écran, sur un fond de
// halos, et se centre sous l'en-tête (72 px).

export function ManifestoScene({ text }: { text: string }) {
  if (!text) return null;
  return (
    <PinnedScene heightVh={190} id="manifeste" className={`bg-ivory text-ink ${PIN_FIT}`}>
      <div className={`relative flex items-center justify-center overflow-hidden pt-[72px] ${PIN_SCREEN}`}>
        <Backdrop />
        <div className="container-site relative py-16 lg:py-20">
          <WordReveal as="h2" text={text} className="type-manifesto mx-auto max-w-[76rem] text-center" />
        </div>
      </div>
    </PinnedScene>
  );
}
