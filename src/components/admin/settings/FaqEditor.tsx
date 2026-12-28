"use client";

import { Plus, X } from "lucide-react";
import MoveButtons from "@/components/admin/ui/MoveButtons";

// Liste de paires question et réponse (type `faq`, specs/05 §6 et §7.1).

type Item = { q: string; a: string };

const MAX_ITEMS = 20;
const MAX_Q = 200;
const MAX_A = 1200;

function parse(raw: string): Item[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return [];
    return data.map((d) => ({ q: String(d?.q ?? ""), a: String(d?.a ?? "") }));
  } catch {
    return [];
  }
}

function serialize(items: Item[]): string {
  return items.length === 0 ? "" : JSON.stringify(items);
}

function Counter({ length, max }: { length: number; max: number }) {
  return <span className={`text-xs ${length > max ? "text-terracotta-deep" : "text-taupe"}`}>{length}/{max}</span>;
}

export default function FaqEditor({
  id,
  value,
  onChange,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
}) {
  const items = parse(value);
  const update = (next: Item[]) => onChange(serialize(next));
  const edit = (i: number, patch: Partial<Item>) => update(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i: number, direction: "up" | "down") => {
    const j = direction === "up" ? i - 1 : i + 1;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
  };

  return (
    <div id={id} tabIndex={-1} aria-describedby={describedBy} className="space-y-4">
      {items.length === 0 && <p className="text-sm text-taupe">Aucune question pour l&apos;instant.</p>}
      <ol className="space-y-4">
        {items.map((item, i) => (
          <li key={i} className="space-y-3 rounded-field border border-line bg-ivory p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="type-label text-taupe">Question {i + 1}</span>
              <span className="inline-flex items-center gap-1">
                <MoveButtons
                  label={`la question ${i + 1}`}
                  canUp={i > 0}
                  canDown={i < items.length - 1}
                  onMove={(d) => move(i, d)}
                />
                <button
                  type="button"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-field text-terracotta-deep hover:bg-nude"
                  aria-label={`Retirer la question ${i + 1}`}
                  onClick={() => update(items.filter((_, j) => j !== i))}
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </span>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between">
                <label htmlFor={`${id}-q${i}`} className="text-sm font-medium text-ink">Question</label>
                <Counter length={item.q.length} max={MAX_Q} />
              </div>
              <input id={`${id}-q${i}`} className="field" value={item.q} onChange={(e) => edit(i, { q: e.target.value })} />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between">
                <label htmlFor={`${id}-a${i}`} className="text-sm font-medium text-ink">Réponse</label>
                <Counter length={item.a.length} max={MAX_A} />
              </div>
              <textarea
                id={`${id}-a${i}`}
                rows={3}
                className="field h-auto py-3"
                value={item.a}
                onChange={(e) => edit(i, { a: e.target.value })}
              />
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn-secondary-light"
        disabled={items.length >= MAX_ITEMS}
        onClick={() => update([...items, { q: "", a: "" }])}
      >
        <Plus className="h-4 w-4" aria-hidden />
        Ajouter une question
      </button>
    </div>
  );
}
