import type { ReactNode } from "react";
import { MotionRoot } from "@/components/motion/MotionRoot";
import { getEnv } from "@/lib/env";
import { getSettings } from "@/lib/settings/store";
import { AudienceTracker } from "./AudienceTracker";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { JsonLd } from "./JsonLd";
import { businessJsonLd } from "./seo";

// Gabarit commun des pages publiques (specs/06 §2.2) : lien d'évitement,
// en-tête, contenu, pied de page. Partagé par le groupe (public) et la page
// 404 racine. Porte aussi les données structurées de l'activité (§2.6).

export async function PublicShell({ children }: { children: ReactNode }) {
  const jsonLd = businessJsonLd(await getSettings(), getEnv().SITE_URL);
  return (
    <>
      <JsonLd data={jsonLd} />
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
      <AudienceTracker />
    </>
  );
}
