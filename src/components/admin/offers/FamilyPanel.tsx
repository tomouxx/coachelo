"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "@/components/admin/api";
import Switch from "@/components/admin/ui/Switch";
import { SAVED } from "@/components/admin/ui/StatusRegion";
import type { AdminFamily, AdminFamilyFields } from "@/lib/catalog/admin-views";
import { useOffers } from "./context";
import FamilyForm from "./FamilyForm";
import { failureStatus } from "./form";
import OfferRow from "./OfferRow";

// Panneau repliable d'une famille (specs/05 §3.1) : en-tête avec le nombre
// d'offres visibles et l'interrupteur, réglages de la famille, lignes d'offre.

export default function FamilyPanel({
  family,
  onEdit,
  onCreate,
}: {
  family: AdminFamily;
  onEdit: (offerId: string) => void;
  onCreate: () => void;
}) {
  const { notify, replaceFamily } = useOffers();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const visibleCount = family.offers.filter((o) => o.visible).length;
  const bodyId = `family-${family.id}-body`;

  async function toggleVisible(visible: boolean) {
    setPending(true);
    try {
      replaceFamily(await apiFetch<AdminFamilyFields>("PATCH", `/api/admin/families/${family.id}`, { visible }));
      notify(SAVED);
    } catch (err) {
      notify(failureStatus(err));
    }
    setPending(false);
  }

  return (
    <section className={`rounded-card border border-line bg-ivory shadow-card ${family.visible ? "" : "opacity-80"}`}>
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <ChevronDown aria-hidden className={`h-5 w-5 shrink-0 text-taupe transition-transform ${open ? "" : "-rotate-90"}`} />
          <span className="type-h4 truncate text-ink">{family.name}</span>
          <span className="shrink-0 text-sm text-taupe">
            {visibleCount} {visibleCount > 1 ? "offres visibles" : "offre visible"}
          </span>
        </button>
        <div className="flex items-center gap-3 text-sm text-ink">
          <span aria-hidden>Visible sur le site</span>
          <span className={pending ? "pointer-events-none opacity-60" : ""}>
            <Switch
              id={`family-${family.id}-visible`}
              checked={family.visible}
              onChange={(v) => void toggleVisible(v)}
              label={`${family.name}, visible sur le site`}
            />
          </span>
        </div>
      </div>

      <div id={bodyId} hidden={!open} className="border-t border-line">
        <div className="px-5 py-4">
          <button
            type="button"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((v) => !v)}
            className="text-sm font-medium text-terracotta-deep underline-offset-4 hover:underline"
          >
            {settingsOpen ? "Masquer les réglages de la famille" : "Modifier la famille"}
          </button>
          {settingsOpen && <FamilyForm family={family} />}
        </div>

        {family.offers.length === 0 ? (
          <p className="px-5 pb-4 text-sm text-taupe">Aucune offre dans cette famille.</p>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {family.offers.map((offer, i) => (
              <OfferRow
                key={offer.id}
                offer={offer}
                canUp={i > 0}
                canDown={i < family.offers.length - 1}
                onEdit={() => onEdit(offer.id)}
              />
            ))}
          </ul>
        )}

        <div className="border-t border-line px-5 py-4">
          <button type="button" className="btn-secondary-light" onClick={onCreate}>
            <Plus aria-hidden className="h-4 w-4" />
            Ajouter une offre
          </button>
        </div>
      </div>
    </section>
  );
}
