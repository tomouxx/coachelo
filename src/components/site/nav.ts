import { flag } from "@/lib/settings/store";
import type { Settings } from "@/lib/settings/types";

// Menu du site public (specs/06 §2.3).

export interface NavItem {
  href: string;
  label: string;
}

export function buildNav(s: Settings): NavItem[] {
  const items: NavItem[] = [
    { href: "/", label: "Accueil" },
    { href: "/offres", label: "Offres" },
    { href: "/a-propos", label: "À propos" },
    { href: "/contact", label: "Contact" },
  ];
  if (flag(s, "feature.blog")) items.push({ href: "/blog", label: "Blog" });
  return items;
}

/** Lien de la page courante : égalité pour l'accueil, préfixe de chemin sinon. */
export function isCurrent(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
