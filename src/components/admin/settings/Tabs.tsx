"use client";

import { useRef, type KeyboardEvent } from "react";

// Onglets d'un écran, l'onglet actif étant porté par `?onglet=` (specs/05 §6).

export interface Tab {
  slug: string;
  label: string;
}

export function tabSlug(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Écrit l'onglet dans l'URL sans recharger la page. */
export function syncTabInUrl(slug: string): void {
  const url = new URL(window.location.href);
  url.searchParams.set("onglet", slug);
  window.history.replaceState(null, "", url);
}

export function tabIds(prefix: string, slug: string): { tab: string; panel: string } {
  return { tab: `${prefix}-tab-${slug}`, panel: `${prefix}-panel-${slug}` };
}

export default function Tabs({
  prefix,
  tabs,
  active,
  onSelect,
  label,
}: {
  prefix: string;
  tabs: Tab[];
  active: string;
  onSelect: (slug: string) => void;
  label: string;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((t) => t.slug === active);
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (delta === 0) return;
    event.preventDefault();
    const next = tabs[(index + delta + tabs.length) % tabs.length];
    onSelect(next.slug);
    refs.current[next.slug]?.focus();
  }

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex flex-wrap gap-2 border-b border-line pb-3">
      {tabs.map((t) => {
        const selected = t.slug === active;
        const ids = tabIds(prefix, t.slug);
        return (
          <button
            key={t.slug}
            ref={(el) => {
              refs.current[t.slug] = el;
            }}
            id={ids.tab}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={ids.panel}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(t.slug)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              selected ? "bg-ink text-ivory" : "text-ink hover:bg-nude"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
