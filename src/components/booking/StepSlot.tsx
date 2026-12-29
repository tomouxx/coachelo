"use client";

import { formatDay, type Day } from "@/lib/time/zurich";
import { MSG } from "./messages";
import type { Slot } from "./requests";
import { displaySlots, groupSlots } from "./views";

// Étape Créneau (specs/04 §5) : un groupe de boutons radio, à la demi-heure,
// rangés en matin, après-midi et soir pour qu'on trouve son heure d'un regard.

export interface StepSlotProps {
  day: Day;
  slots: Slot[];
  selected: number | null;
  onSelect: (startMin: number) => void;
}

export function StepSlot({ day, slots, selected, onSelect }: StepSlotProps) {
  const groups = groupSlots(displaySlots(slots));
  return (
    <fieldset>
      <legend className="type-small mb-4 font-medium text-ink">
        Créneaux disponibles le {formatDay(day, "short")}
      </legend>
      {groups.length === 0 ? (
        <p className="type-small text-ink">{MSG.noSlot}</p>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.title} role="group" aria-labelledby={`creneaux-${group.title}`}>
              <p id={`creneaux-${group.title}`} className="type-small mb-2 text-ink/80">
                {group.title}
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                {group.slots.map((slot) => (
                  <label key={slot.startMin} className="cursor-pointer">
                    <input
                      type="radio"
                      name="slot"
                      value={slot.startMin}
                      checked={selected === slot.startMin}
                      onChange={() => onSelect(slot.startMin)}
                      className="peer sr-only"
                    />
                    <span className="flex min-h-12 items-center justify-center rounded-full border border-line bg-ivory px-3 text-sm tabular-nums text-ink transition-colors hover:border-rose peer-checked:border-rose peer-checked:bg-rose peer-checked:font-medium peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-terracotta-deep">
                      {slot.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </fieldset>
  );
}
