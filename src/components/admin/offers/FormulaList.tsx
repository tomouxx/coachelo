"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "@/components/admin/api";
import MoveButtons from "@/components/admin/ui/MoveButtons";
import { SAVED } from "@/components/admin/ui/StatusRegion";
import type { AdminFormula, AdminOffer } from "@/lib/catalog/admin-views";
import { currentPrice } from "@/lib/catalog/pricing";
import { useOffers, type OrderItem } from "./context";
import { useDeleteDialog } from "./DeleteDialog";
import { failureStatus } from "./form";
import FormulaForm from "./FormulaForm";

// Onglet « Formules » du panneau latéral : une carte repliable par formule,
// ordre, suppression et ajout (specs/05 §3.2 et §3.3).

const BOOKING_LABELS = { SLOT: "Sur créneau", REQUEST: "Sur demande", NONE: "Non réservable" } as const;

function FormulaCard({
  formula,
  canUp,
  canDown,
  onMove,
  onDelete,
}: {
  formula: AdminFormula;
  canUp: boolean;
  canDown: boolean;
  onMove: (direction: "up" | "down") => void;
  onDelete: () => void;
}) {
  const { pricing } = useOffers();
  const [open, setOpen] = useState(false);
  const price = currentPrice(formula, pricing);
  return (
    <li className={`rounded-card border border-line ${formula.visible ? "bg-ivory" : "bg-nude/40"}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 text-taupe transition-transform ${open ? "" : "-rotate-90"}`} />
          <span className="min-w-0">
            <span className={`block truncate font-medium ${formula.visible ? "text-ink" : "text-taupe"}`}>
              {formula.label}
              {!formula.visible && " (masquée)"}
            </span>
            <span className="block text-sm text-taupe">
              {price.text}
              {price.unit && ` ${price.unit}`} · {BOOKING_LABELS[formula.bookingMode]}
            </span>
          </span>
        </button>
        <MoveButtons label={formula.label} canUp={canUp} canDown={canDown} onMove={onMove} />
      </div>
      {open && (
        <div className="border-t border-line px-4 py-4">
          <FormulaForm offerId={formula.offerId} formula={formula} onDelete={onDelete} />
        </div>
      )}
    </li>
  );
}

export default function FormulaList({ offer }: { offer: AdminOffer }) {
  const { notify, applyOrder, removeFormula, replaceFormula } = useOffers();
  const { ask, dialog } = useDeleteDialog();
  const [adding, setAdding] = useState(false);

  async function move(formula: AdminFormula, direction: "up" | "down") {
    try {
      applyOrder("formula", await apiFetch<OrderItem[]>("POST", "/api/admin/catalog/reorder", { kind: "formula", id: formula.id, direction }));
      notify(SAVED);
    } catch (err) {
      notify(failureStatus(err));
    }
  }

  function remove(formula: AdminFormula) {
    ask({
      title: `Supprimer la formule « ${formula.label} » ?`,
      path: `/api/admin/formulas/${formula.id}`,
      onDeleted: () => removeFormula(formula),
      hide: async () => {
        replaceFormula(await apiFetch<AdminFormula>("PATCH", `/api/admin/formulas/${formula.id}`, { visible: false }));
      },
    });
  }

  return (
    <div className="space-y-4">
      {offer.formulas.length === 0 && <p className="text-sm text-taupe">Cette offre n&apos;a pas encore de formule.</p>}
      <ul className="space-y-3">
        {offer.formulas.map((formula, i) => (
          <FormulaCard
            key={formula.id}
            formula={formula}
            canUp={i > 0}
            canDown={i < offer.formulas.length - 1}
            onMove={(d) => void move(formula, d)}
            onDelete={() => remove(formula)}
          />
        ))}
      </ul>
      {adding ? (
        <div className="rounded-card border border-line px-4 py-4">
          <h3 className="mb-4 font-medium text-ink">Nouvelle formule</h3>
          <FormulaForm offerId={offer.id} formula={null} onCreated={() => setAdding(false)} onCancelCreate={() => setAdding(false)} />
        </div>
      ) : (
        <button type="button" className="btn-secondary-light" onClick={() => setAdding(true)}>
          <Plus aria-hidden className="h-4 w-4" />
          Ajouter une formule
        </button>
      )}
      {dialog}
    </div>
  );
}
