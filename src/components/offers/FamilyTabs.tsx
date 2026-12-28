"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Sélecteur des familles, collant sous l'en-tête (specs/06 §6.1 et §6.2).
// Liens d'ancre (« #sport ») : la section à l'écran est repérée par
// IntersectionObserver et son lien porte aria-current="true". Liens de page :
// `current` désigne la page affichée, qui porte aria-current="page".

export interface FamilyTab {
  href: string;
  label: string;
}

export interface FamilyTabsProps {
  items: FamilyTab[];
  current?: string;
  className?: string;
}

function anchorIds(items: FamilyTab[]): string[] {
  return items.filter((i) => i.href.startsWith("#")).map((i) => i.href.slice(1));
}

export function FamilyTabs({ items, current, className }: FamilyTabsProps) {
  const [visible, setVisible] = useState<string | null>(null);
  const idsKey = anchorIds(items).join(" ");

  useEffect(() => {
    const ids = idsKey ? idsKey.split(" ") : [];
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const shown = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) shown.add(e.target.id);
          else shown.delete(e.target.id);
        }
        setVisible(ids.find((id) => shown.has(id)) ?? null);
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [idsKey]);

  const ariaCurrent = (href: string): "page" | "true" | undefined => {
    if (current !== undefined) return href === current ? "page" : undefined;
    return href === `#${visible}` ? "true" : undefined;
  };

  return (
    <nav
      aria-label="Familles d'offres"
      className={`sticky top-[72px] z-30 border-b border-line bg-ivory/90 backdrop-blur-md ${className ?? ""}`}
    >
      <ul className="container-site flex gap-2 overflow-x-auto py-3 sm:justify-center">
        {items.map((item) => (
          <li key={item.href} className="shrink-0">
            <Link
              href={item.href}
              aria-current={ariaCurrent(item.href)}
              className="type-label inline-flex min-h-12 items-center rounded-full px-5 text-ink transition-colors hover:bg-nude aria-[current]:bg-ink aria-[current]:text-ivory"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
