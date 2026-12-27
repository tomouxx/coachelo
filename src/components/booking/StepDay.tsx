"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { Day } from "@/lib/time/zurich";
import {
  addMonths,
  dayLabel,
  firstSelectable,
  isSelectable,
  monthGrid,
  monthInRange,
  monthLabel,
  monthOf,
  moveFocus,
  WEEKDAY_HEADERS,
  type CalendarBounds,
  type CalendarKey,
  type Month,
} from "./calendar";

// Étape Date (specs/04 §5) : calendrier mensuel, lundi en première colonne.

export interface StepDayProps {
  bounds: CalendarBounds;
  selectedDay: Day | null;
  /** Annonce de la zone `aria-live` (nombre de créneaux, jour sans créneau). */
  announcement: string;
  loading: boolean;
  /** Reçoit le `data-day` de la case cliquée, tel quel. */
  onSelect: (day: Day) => void;
}

const KEYS = new Set<string>(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown"]);

export function StepDay({ bounds, selectedDay, announcement, loading, onSelect }: StepDayProps) {
  const [view, setView] = useState<Month>(() => monthOf(selectedDay ?? bounds.today));
  const [focusDay, setFocusDay] = useState<Day | null>(null);
  const pendingFocus = useRef<Day | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);

  useEffect(() => {
    const day = pendingFocus.current;
    if (!day) return;
    pendingFocus.current = null;
    tableRef.current?.querySelector<HTMLButtonElement>(`[data-day="${day}"]`)?.focus();
  });

  const inView = (day: Day | null): day is Day =>
    day !== null && monthOf(day).year === view.year && monthOf(day).month === view.month && isSelectable(day, bounds);
  const tabbable = inView(focusDay) ? focusDay : inView(selectedDay) ? selectedDay : firstSelectable(view, bounds);

  const prev = addMonths(view, -1);
  const next = addMonths(view, 1);

  function changeMonth(target: Month) {
    if (monthInRange(target, bounds)) setView(target);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, day: Day) {
    if (!KEYS.has(event.key)) return;
    event.preventDefault();
    const target = moveFocus(day, event.key as CalendarKey, bounds);
    if (!target) return;
    pendingFocus.current = target;
    setFocusDay(target);
    setView(monthOf(target));
  }

  function onClick(event: MouseEvent<HTMLButtonElement>) {
    const day = event.currentTarget.dataset.day;
    if (day) {
      setFocusDay(day);
      onSelect(day);
    }
  }

  return (
    <div>
      <div className="rounded-card border border-line bg-nude p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-ivory disabled:opacity-30"
            aria-label="Mois précédent"
            disabled={!monthInRange(prev, bounds)}
            onClick={() => changeMonth(prev)}
          >
            <ChevronLeft aria-hidden="true" size={20} />
          </button>
          <p className="type-small font-medium capitalize text-ink" aria-hidden="true">
            {monthLabel(view)}
          </p>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-ivory disabled:opacity-30"
            aria-label="Mois suivant"
            disabled={!monthInRange(next, bounds)}
            onClick={() => changeMonth(next)}
          >
            <ChevronRight aria-hidden="true" size={20} />
          </button>
        </div>

        <table ref={tableRef} role="grid" className="w-full table-fixed border-separate border-spacing-y-1">
          <caption className="sr-only">{monthLabel(view)}</caption>
          <thead>
            <tr>
              {WEEKDAY_HEADERS.map((w) => (
                <th key={w.name} scope="col" abbr={w.name} className="pb-2 text-xs font-medium text-ink/80">
                  {w.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monthGrid(view.year, view.month).map((week, i) => (
              <tr key={i}>
                {week.map((day, j) =>
                  day === null ? (
                    <td key={j} />
                  ) : (
                    <td key={day} className="text-center">
                      <DayButton
                        day={day}
                        selectable={isSelectable(day, bounds)}
                        pressed={day === selectedDay}
                        tabbable={day === tabbable}
                        onClick={onClick}
                        onKeyDown={(e) => onKeyDown(e, day)}
                      />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p aria-live="polite" className="type-small mt-4 min-h-6 text-ink">
        {loading ? "Recherche des créneaux…" : announcement}
      </p>
    </div>
  );
}

interface DayButtonProps {
  day: Day;
  selectable: boolean;
  pressed: boolean;
  tabbable: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

function DayButton({ day, selectable, pressed, tabbable, onClick, onKeyDown }: DayButtonProps) {
  const tone = pressed
    ? "bg-rose text-ink font-medium"
    : selectable
      ? "bg-sage/40 text-ink hover:bg-sage"
      : "text-ink/40";
  return (
    <button
      type="button"
      data-day={day}
      aria-label={dayLabel(day)}
      aria-pressed={pressed}
      disabled={!selectable}
      tabIndex={tabbable ? 0 : -1}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={`mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full text-sm transition-colors ${tone}`}
    >
      {Number(day.slice(8))}
    </button>
  );
}
