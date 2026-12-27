"use client";

import { formatDay, type Day } from "@/lib/time/zurich";
import type { Slot } from "./requests";

// Étape Créneau (specs/04 §5) : un groupe de boutons radio, un par heure.

export interface StepSlotProps {
  day: Day;
  slots: Slot[];
  selected: number | null;
  onSelect: (startMin: number) => void;
}

export function StepSlot({ day, slots, selected, onSelect }: StepSlotProps) {
  return (
    <fieldset>
      <legend className="type-small mb-3 font-medium text-ink">
        Créneaux disponibles le {formatDay(day, "short")}
      </legend>
      {slots.length === 0 ? (
        <p className="type-small text-ink">Aucun créneau ce jour-là. Choisis une autre date.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {slots.map((slot) => (
            <label key={slot.startMin} className="cursor-pointer">
              <input
                type="radio"
                name="slot"
                value={slot.startMin}
                checked={selected === slot.startMin}
                onChange={() => onSelect(slot.startMin)}
                className="peer sr-only"
              />
              <span className="inline-flex min-h-12 min-w-20 items-center justify-center rounded-full border border-line bg-ivory px-4 text-sm text-ink transition-colors hover:border-rose peer-checked:border-rose peer-checked:bg-rose peer-checked:font-medium peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-terracotta-deep">
                {slot.label}
              </span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
