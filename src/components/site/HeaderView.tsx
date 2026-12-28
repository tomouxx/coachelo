import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "./BrandMark";
import { HeaderNav } from "./HeaderNav";
import type { NavItem } from "./nav";

// Partie d'affichage de l'en-tête (specs/06 §2.3), sans accès aux réglages :
// `Header` la remplit côté serveur, l'écran Identité du back-office l'utilise
// comme aperçu avec les valeurs en cours de saisie (specs/05 §6, point 3).

export interface HeaderViewProps {
  name: string;
  title: string;
  /** Image du logo déjà rendue (`SiteImage` sur le site), ou `null` pour le monogramme suivi du nom. */
  logo: ReactNode | null;
  nav: NavItem[];
  /** Faux pour l'aperçu : la barre ne colle pas au haut de la fenêtre. */
  sticky?: boolean;
}

export function HeaderView({ name, title, logo, nav, sticky = true }: HeaderViewProps) {
  const position = sticky ? "sticky top-0 z-40" : "relative";
  return (
    <header className={`${position} h-header bg-ivory/80 backdrop-blur-md`}>
      <div className="container-site relative flex h-full items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-4">
          {logo ?? (
            <>
              <BrandMark className="h-12" />
              <span className="font-display text-2xl leading-none text-ink">{name}</span>
            </>
          )}
          {title && (
            <span className="hidden text-[11px] font-medium uppercase tracking-[0.18em] text-taupe sm:inline [font-variant-caps:all-small-caps]">
              {title}
            </span>
          )}
        </Link>

        <div className="flex items-center gap-4 lg:gap-8">
          <HeaderNav items={nav} />
          <Link href="/reservation" className="btn-primary hidden sm:inline-flex">
            Réserver
          </Link>
        </div>
      </div>
    </header>
  );
}
