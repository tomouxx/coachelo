"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiFetch, errorMessage } from "@/components/admin/api";
import type { AdminFormula } from "@/lib/catalog/admin-views";
import type { PriceHistoryItem } from "@/lib/catalog/admin-prices";
import { formatPrice } from "@/lib/catalog/pricing";
import { formatDay, utcToZurich } from "@/lib/time/zurich";

// Historique et restauration d'un prix (specs/05 §4.6). Une restauration est
// elle-même consignée, donc annulable.

const PENDING_MESSAGE = "Enregistre ou annule tes modifications avant de rétablir un prix.";

function price(cents: number | null): string {
  return cents === null ? "vide" : formatPrice(cents);
}

export default function HistoryPanel({
  formula,
  names,
  locked,
  onRestored,
  onClose,
}: {
  formula: AdminFormula;
  names: Record<string, string>;
  locked: boolean;
  onRestored: (formula: AdminFormula) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<PriceHistoryItem[] | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    ref.current?.showModal();
    let alive = true;
    apiFetch<PriceHistoryItem[]>("GET", `/api/admin/prices/${formula.id}/history`)
      .then((list) => alive && setItems(list))
      .catch((err: unknown) => {
        if (!alive) return;
        setItems([]);
        setMessage(errorMessage(err));
      });
    return () => {
      alive = false;
    };
  }, [formula.id]);

  async function restore(historyId: string) {
    if (locked) {
      setMessage(PENDING_MESSAGE);
      return;
    }
    setPending(true);
    try {
      const updated = await apiFetch<AdminFormula>("POST", `/api/admin/prices/${formula.id}/restore`, { historyId });
      onRestored(updated);
      setItems(await apiFetch<PriceHistoryItem[]>("GET", `/api/admin/prices/${formula.id}/history`));
      setMessage("Prix rétabli.");
    } catch (err) {
      setMessage(errorMessage(err));
    }
    setPending(false);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="history-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="w-[min(34rem,calc(100vw-2rem))] rounded-card bg-ivory p-6 text-ink shadow-card backdrop:bg-ink/40"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="history-title" className="type-h4">Historique des prix</h2>
          <p className="mt-1 text-sm text-taupe">
            {formula.label} · actuellement {price(formula.launchPriceCents)} · {price(formula.fullPriceCents)}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-nude">
          <X aria-hidden className="h-5 w-5" />
        </button>
      </div>

      {locked && <p className="mt-4 rounded-field bg-nude px-4 py-3 text-sm">{PENDING_MESSAGE}</p>}

      {items === null ? (
        <p className="mt-6 text-sm text-taupe">Chargement…</p>
      ) : items.length === 0 ? (
        <p className="mt-6 text-sm text-taupe">Aucun changement de prix enregistré pour cette formule.</p>
      ) : (
        <ul className="mt-6 divide-y divide-line">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <p className="text-sm">
                <span className="font-medium tabular-nums">
                  {price(item.launchPriceCents)} · {price(item.fullPriceCents)}
                </span>
                <span className="text-taupe">
                  , remplacé le {formatDay(utcToZurich(new Date(item.changedAt)).day, "short")} par {names[item.changedBy] ?? item.changedBy}
                </span>
              </p>
              <button type="button" className="btn-secondary-light min-h-10 px-4" disabled={locked || pending} onClick={() => void restore(item.id)}>
                Rétablir
              </button>
            </li>
          ))}
        </ul>
      )}

      <p role="status" aria-live="polite" className="mt-4 min-h-6 text-sm">
        {message}
      </p>
    </dialog>
  );
}
