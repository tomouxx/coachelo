"use client";

import { createContext, useContext } from "react";
import type { MediaView } from "@/app/api/admin/media/view";
import type { Status } from "@/components/admin/ui/StatusRegion";
import type { AdminFamilyFields, AdminFormula, AdminOffer } from "@/lib/catalog/admin-views";
import type { Place, PricingContext } from "@/lib/catalog/types";

// État partagé de l'écran Offres : chaque composant remplace sa part de
// l'arbre par la réponse du serveur, sans recharger la page (specs/05 §1.2).

export interface OrderItem {
  id: string;
  sortOrder: number;
}

export interface OffersActions {
  pricing: PricingContext;
  placeLabels: Record<Place, string>;
  library: MediaView[];
  setLibrary: (library: MediaView[]) => void;
  notify: (status: Status) => void;
  replaceFamily: (family: AdminFamilyFields) => void;
  replaceOffer: (offer: AdminOffer) => void;
  removeOffer: (id: string) => void;
  replaceFormula: (formula: AdminFormula) => void;
  removeFormula: (formula: AdminFormula) => void;
  applyOrder: (kind: "offer" | "formula", list: OrderItem[]) => void;
}

export const OffersContext = createContext<OffersActions | null>(null);

export function useOffers(): OffersActions {
  const ctx = useContext(OffersContext);
  if (!ctx) throw new Error("OffersContext absent");
  return ctx;
}

/** Formule affichée en tête d'une offre : la formule mise en avant, sinon la première. */
export function featuredOf(offer: AdminOffer): AdminFormula | null {
  return offer.formulas.find((f) => f.id === offer.featuredFormulaId) ?? offer.formulas[0] ?? null;
}
