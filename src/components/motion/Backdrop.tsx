import type { CSSProperties } from "react";
import { mediaUrl } from "@/lib/media/store";
import { getSettings } from "@/lib/settings/store";
import { Parallax } from "./Parallax";

// Fond d'un bloc d'ouverture sans photo : le logo du site en très grand, coupé
// par le bord droit du bloc, à peine teinté, qui glisse moins vite que la page
// (specs/06 §4.4). C'est l'élément en parallaxe des pages sans photo, et il
// appartient à la marque : il remplace les halos en dégradé, qui pouvaient
// décorer n'importe quel site. Le bloc parent porte `relative overflow-hidden`,
// son contenu `relative`. Purement décoratif.

/** Monogramme du dépôt, quand aucun logo n'est téléversé dans Identité. */
export const DEFAULT_LOGO = "/monogramme-transparent.png";

export async function Backdrop() {
  const settings = await getSettings();
  const logo = mediaUrl(settings["brand.logo"]?.trim()) ?? DEFAULT_LOGO;
  const image: CSSProperties = {
    backgroundImage: `url("${logo}")`,
    backgroundSize: "contain",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  };
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <Parallax
        speed={0.2}
        className="absolute -right-[22vw] top-1/2 -mt-[30vw] aspect-square w-[60vw] opacity-[0.09] sm:-right-[14vw] sm:-mt-[21vw] sm:w-[42vw] lg:-right-[8rem] lg:-mt-[17rem] lg:w-[34rem]"
      >
        <div className="h-full w-full" style={image} />
      </Parallax>
    </div>
  );
}
