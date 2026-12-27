"use client";

import { useMemo, useState } from "react";
import type { MediaView } from "@/app/api/admin/media/view";
import StatusRegion, { type Status } from "@/components/admin/ui/StatusRegion";
import type { AdminFamily, AdminOffer } from "@/lib/catalog/admin-views";
import type { Place, PricingContext } from "@/lib/catalog/types";
import { OffersContext, type OffersActions, type OrderItem } from "./context";
import FamilyPanel from "./FamilyPanel";
import OfferDrawer from "./OfferDrawer";

// Écran Offres (specs/05 §3) : un panneau par famille, une ligne par offre,
// un panneau latéral pour modifier une offre et ses formules.

export type DrawerTarget = { offerId: string } | { familyId: string; offerId: null } | null;

function sortByOrder<T extends { id: string; sortOrder: number }>(items: T[], list: OrderItem[]): T[] {
  const rank = new Map(list.map((i) => [i.id, i.sortOrder]));
  return items
    .map((item) => ({ ...item, sortOrder: rank.get(item.id) ?? item.sortOrder }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function mapOffers(families: AdminFamily[], fn: (offer: AdminOffer) => AdminOffer): AdminFamily[] {
  return families.map((f) => ({ ...f, offers: f.offers.map(fn) }));
}

export default function OffersScreen({
  families: initial,
  pricing,
  placeLabels,
  library: initialLibrary,
}: {
  families: AdminFamily[];
  pricing: PricingContext;
  placeLabels: Record<Place, string>;
  library: MediaView[];
}) {
  const [families, setFamilies] = useState(initial);
  const [library, setLibrary] = useState(initialLibrary);
  const [status, setStatus] = useState<Status>(null);
  const [target, setTarget] = useState<DrawerTarget>(null);

  const actions = useMemo<OffersActions>(
    () => ({
      pricing,
      placeLabels,
      library,
      setLibrary,
      notify: setStatus,
      replaceFamily: (family) =>
        setFamilies((list) => list.map((f) => (f.id === family.id ? { ...family, offers: f.offers } : f))),
      replaceOffer: (offer) =>
        setFamilies((list) =>
          list.map((f) => {
            if (f.id !== offer.familyId) return f;
            const exists = f.offers.some((o) => o.id === offer.id);
            const offers = exists ? f.offers.map((o) => (o.id === offer.id ? offer : o)) : [...f.offers, offer];
            return { ...f, offers };
          }),
        ),
      removeOffer: (id) => setFamilies((list) => list.map((f) => ({ ...f, offers: f.offers.filter((o) => o.id !== id) }))),
      replaceFormula: (formula) =>
        setFamilies((list) =>
          mapOffers(list, (o) => {
            if (o.id !== formula.offerId) return o;
            const exists = o.formulas.some((x) => x.id === formula.id);
            const formulas = exists ? o.formulas.map((x) => (x.id === formula.id ? formula : x)) : [...o.formulas, formula];
            return { ...o, formulas };
          }),
        ),
      removeFormula: (formula) =>
        setFamilies((list) =>
          mapOffers(list, (o) => (o.id === formula.offerId ? { ...o, formulas: o.formulas.filter((x) => x.id !== formula.id) } : o)),
        ),
      applyOrder: (kind, order) =>
        setFamilies((list) =>
          kind === "offer"
            ? list.map((f) => (f.offers.some((o) => o.id === order[0]?.id) ? { ...f, offers: sortByOrder(f.offers, order) } : f))
            : mapOffers(list, (o) => (o.formulas.some((x) => x.id === order[0]?.id) ? { ...o, formulas: sortByOrder(o.formulas, order) } : o)),
        ),
    }),
    [pricing, placeLabels, library],
  );

  const offer =
    target && target.offerId ? families.flatMap((f) => f.offers).find((o) => o.id === target.offerId) ?? null : null;
  const drawerFamilyId = target ? ("familyId" in target ? target.familyId : offer?.familyId) : undefined;
  const drawerFamily = families.find((f) => f.id === drawerFamilyId);

  return (
    <OffersContext.Provider value={actions}>
      <header className="mb-8 max-w-3xl">
        <h1 className="type-h2 text-ink">Offres</h1>
        <p className="mt-2 text-taupe">
          Tes quatre familles, leurs offres et leurs formules. Les prix se corrigent plus vite dans l&apos;écran Tarifs.
        </p>
      </header>

      <div className="max-w-4xl space-y-4">
        {families.map((family) => (
          <FamilyPanel
            key={family.id}
            family={family}
            onEdit={(offerId) => setTarget({ offerId })}
            onCreate={() => setTarget({ familyId: family.id, offerId: null })}
          />
        ))}
      </div>

      {target && drawerFamily && (target.offerId === null || offer) && (
        <OfferDrawer
          key={target.offerId ?? `new-${drawerFamily.id}`}
          family={drawerFamily}
          offer={offer}
          onCreated={(created) => setTarget({ offerId: created.id })}
          onClose={() => setTarget(null)}
        />
      )}

      <div className="pointer-events-none fixed bottom-4 right-4 z-50 max-w-sm">
        <div className={status ? "rounded-card border border-line bg-ivory px-5 py-3 shadow-card" : ""}>
          <StatusRegion status={status} />
        </div>
      </div>
    </OffersContext.Provider>
  );
}
