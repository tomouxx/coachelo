"use client";

import { useState, type KeyboardEvent } from "react";
import { niceMax } from "@/lib/audience/model";

// Visites par jour, en colonnes (specs/05 §5.5). Une seule série : le titre
// la nomme, pas de légende. Le détail d'un jour s'affiche au survol et au
// clavier (flèches), et reste lisible dans le tableau sous le graphique.

export interface DayPoint {
  day: string;
  /** Date en toutes lettres, pour l'infobulle. */
  label: string;
  /** Date courte, pour l'axe. */
  tick: string;
  visits: number;
  views: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export default function DailyChart({ points }: { points: DayPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const top = niceMax(Math.max(0, ...points.map((p) => p.visits)));
  const ticks = [top, top / 2, 0];
  const shown = active !== null ? points[active] : null;
  const middle = Math.floor((points.length - 1) / 2);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = e.key === "ArrowRight" ? 1 : -1;
    setActive((i) => Math.min(points.length - 1, Math.max(0, (i ?? (step > 0 ? -1 : points.length)) + step)));
  }

  return (
    <div>
      <div className="flex gap-3">
        <div aria-hidden className="flex h-56 w-8 shrink-0 flex-col justify-between text-right text-xs tabular-nums text-taupe">
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 last:translate-y-1/2">{t}</span>
          ))}
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label="Visites par jour. Flèches gauche et droite pour lire chaque jour."
          className="relative h-56 min-w-0 flex-1 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
          onMouseLeave={() => setActive(null)}
        >
          <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col justify-between">
            {ticks.map((t) => (
              <span key={t} className="block h-px w-full bg-line" />
            ))}
          </div>
          <ol className="relative flex h-full items-end">
            {points.map((p, i) => (
              <li
                key={p.day}
                className="flex h-full min-w-0 flex-1 items-end justify-center px-px"
                onMouseEnter={() => setActive(i)}
              >
                <span className="sr-only">
                  {p.label} : {plural(p.visits, "visite", "visites")}, {plural(p.views, "page vue", "pages vues")}
                </span>
                <span
                  aria-hidden
                  className={`block w-full max-w-6 rounded-t-[4px] transition-colors ${
                    active === i ? "bg-terracotta-deep" : "bg-terracotta"
                  }`}
                  style={{ height: p.visits > 0 ? `max(2px, ${(p.visits / top) * 100}%)` : 0 }}
                />
              </li>
            ))}
          </ol>
          {shown && active !== null && (
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 w-44 -translate-y-2 rounded-field border border-line bg-ivory px-3 py-2 text-sm shadow-card"
              style={{
                left: `clamp(0px, calc(${((active + 0.5) / points.length) * 100}% - 5.5rem), calc(100% - 11rem))`,
              }}
            >
              <p className="text-xs text-taupe">{shown.label}</p>
              <p className="mt-1 text-ink">
                <strong className="font-semibold">{shown.visits}</strong> {shown.visits > 1 ? "visites" : "visite"}
              </p>
              <p className="text-ink">
                <strong className="font-semibold">{shown.views}</strong> {shown.views > 1 ? "pages vues" : "page vue"}
              </p>
            </div>
          )}
        </div>
      </div>
      <div aria-hidden className="ml-11 mt-2 flex justify-between text-xs text-taupe">
        <span>{points[0]?.tick}</span>
        {points.length > 2 && <span>{points[middle]?.tick}</span>}
        <span>{points[points.length - 1]?.tick}</span>
      </div>
    </div>
  );
}
