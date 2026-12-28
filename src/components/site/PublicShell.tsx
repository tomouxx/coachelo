import type { ReactNode } from "react";
import { MotionRoot } from "@/components/motion/MotionRoot";
import { Footer } from "./Footer";
import { Header } from "./Header";

// Gabarit commun des pages publiques (specs/06 §2.2) : lien d'évitement,
// en-tête, contenu, pied de page. Partagé par le groupe (public) et la page
// 404 racine.

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-6 focus:py-3 focus:text-ivory"
      >
        Aller au contenu
      </a>
      <Header />
      <MotionRoot>
        {/* `clip` : une entrée latérale ne crée pas de défilement horizontal, et les scènes collantes tiennent. */}
        <main id="contenu" className="overflow-x-clip">
          {children}
        </main>
      </MotionRoot>
      <Footer />
    </>
  );
}
