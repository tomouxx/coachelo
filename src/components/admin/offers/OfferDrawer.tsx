"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { AdminFamily, AdminOffer } from "@/lib/catalog/admin-views";
import FormulaList from "./FormulaList";
import OfferForm from "./OfferForm";

// Panneau latéral « Modifier » d'une offre (specs/05 §3.1), deux onglets :
// « Offre » et « Formules ». Sans offre, il sert à en créer une.

type Tab = "offer" | "formulas";

export default function OfferDrawer({
  family,
  offer,
  onCreated,
  onClose,
}: {
  family: AdminFamily;
  offer: AdminOffer | null;
  onCreated: (offer: AdminOffer) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("offer");
  const closeRef = useRef<HTMLButtonElement>(null);
  const title = offer ? `Modifier : ${offer.name}` : `Nouvelle offre · ${family.name}`;

  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const tabs: { id: Tab; label: string; disabled: boolean }[] = [
    { id: "offer", label: "Offre", disabled: false },
    { id: "formulas", label: offer ? `Formules (${offer.formulas.length})` : "Formules", disabled: !offer },
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" aria-label="Fermer le panneau" tabIndex={-1} className="absolute inset-0 bg-ink/30" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="offer-drawer-title"
        className="relative flex h-full w-full max-w-xl flex-col bg-ivory shadow-card"
      >
        <header className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
          <h2 id="offer-drawer-title" className="type-h4 truncate text-ink">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-nude"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        </header>

        <div role="tablist" aria-label="Contenu du panneau" className="flex gap-2 border-b border-line px-6">
          {tabs.map((t) => (
            <button
              key={t.id}
              id={`offer-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`offer-panel-${t.id}`}
              disabled={t.disabled}
              onClick={() => setTab(t.id)}
              className={`-mb-px border-b-2 px-3 py-3 text-sm font-medium disabled:opacity-40 ${
                tab === t.id ? "border-terracotta-deep text-ink" : "border-transparent text-taupe hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div id="offer-panel-offer" role="tabpanel" aria-labelledby="offer-tab-offer" hidden={tab !== "offer"}>
            <OfferForm familyId={family.id} offer={offer} onCreated={onCreated} onDeleted={onClose} />
          </div>
          {offer && (
            <div id="offer-panel-formulas" role="tabpanel" aria-labelledby="offer-tab-formulas" hidden={tab !== "formulas"}>
              <FormulaList offer={offer} />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
