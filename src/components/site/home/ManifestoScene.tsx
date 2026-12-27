import { PinnedScene } from "@/components/motion/PinnedScene";
import { WordReveal } from "@/components/motion/WordReveal";
import { PIN_FIT, PIN_SCREEN } from "./parts";

// Scène 2, manifeste (specs/06 §5) : une phrase révélée mot à mot.

export function ManifestoScene({ text }: { text: string }) {
  if (!text) return null;
  return (
    <PinnedScene heightVh={225} id="manifeste" className={`bg-ivory text-ink ${PIN_FIT}`}>
      <div className={`container-site flex items-center justify-center py-24 lg:py-32 ${PIN_SCREEN}`}>
        <WordReveal as="h2" text={text} className="type-h2 max-w-5xl text-center" />
      </div>
    </PinnedScene>
  );
}
