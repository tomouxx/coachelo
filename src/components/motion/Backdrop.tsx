import { Parallax } from "./Parallax";

// Deux halos doux en arrière-plan d'un bloc, qui glissent à des vitesses
// opposées pendant le défilement : la parallaxe des pages sans photo
// (specs/06 §4.4). Le bloc parent porte `relative overflow-hidden`, son
// contenu `relative`. Un masque les fait disparaître vers le bas du bloc, pour
// qu'aucun bord net n'apparaisse à la jonction avec le bloc suivant. Purement
// décoratif.

export function Backdrop({ tone = "light" }: { tone?: "light" | "dark" }) {
  const warm = tone === "dark" ? "decor-halo-warm-dark" : "decor-halo-warm";
  const cool = tone === "dark" ? "decor-halo-cool-dark" : "decor-halo-cool";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent)]"
    >
      <Parallax speed={0.24} className="absolute -right-32 -top-40 h-[26rem] w-[26rem] sm:h-[38rem] sm:w-[38rem]">
        <div className={`h-full w-full rounded-full ${warm}`} />
      </Parallax>
      <Parallax speed={-0.18} className="absolute -bottom-48 -left-40 h-[22rem] w-[22rem] sm:h-[32rem] sm:w-[32rem]">
        <div className={`h-full w-full rounded-full ${cool}`} />
      </Parallax>
    </div>
  );
}
