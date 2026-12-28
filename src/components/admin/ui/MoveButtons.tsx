"use client";

import { ArrowDown, ArrowUp } from "lucide-react";

// Monter, descendre un élément d'une liste (specs/05 §1.2).

export default function MoveButtons({
  label,
  canUp,
  canDown,
  onMove,
}: {
  /** Nom de l'élément, repris dans les libellés accessibles. */
  label: string;
  canUp: boolean;
  canDown: boolean;
  onMove: (direction: "up" | "down") => void;
}) {
  const btn = "inline-flex h-9 w-9 items-center justify-center rounded-field text-ink hover:bg-nude disabled:opacity-40";
  return (
    <span className="inline-flex gap-1">
      <button type="button" className={btn} disabled={!canUp} onClick={() => onMove("up")} aria-label={`Monter ${label}`}>
        <ArrowUp className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" className={btn} disabled={!canDown} onClick={() => onMove("down")} aria-label={`Descendre ${label}`}>
        <ArrowDown className="h-4 w-4" aria-hidden />
      </button>
    </span>
  );
}
