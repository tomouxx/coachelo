"use client";

import { useState } from "react";
import { apiFetch } from "@/components/admin/api";
import type { AdminFamily } from "@/lib/catalog/admin-views";

// Photos des familles et des offres, modifiées depuis l'onglet « Toutes les
// photos » de Contenu du site : mêmes routes que l'écran Offres (specs/05 §3),
// envoyées avec le bouton Enregistrer de l'écran.

export type PhotoTarget = "family" | "offer";

const ROUTES: Record<PhotoTarget, string> = { family: "/api/admin/families", offer: "/api/admin/offers" };

function slot(target: PhotoTarget, id: string): string {
  return `${target}:${id}`;
}

function initial(families: readonly AdminFamily[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of families) {
    out[slot("family", f.id)] = f.imageId ?? "";
    for (const o of f.offers) out[slot("offer", o.id)] = o.imageId ?? "";
  }
  return out;
}

export function useCatalogPhotos(families: readonly AdminFamily[]) {
  const [saved, setSaved] = useState(() => initial(families));
  const [values, setValues] = useState(saved);
  const changed = Object.keys(values).filter((k) => values[k] !== saved[k]);

  return {
    dirty: changed.length > 0,
    get: (target: PhotoTarget, id: string) => values[slot(target, id)] ?? "",
    set(target: PhotoTarget, id: string, imageId: string): void {
      setValues((v) => ({ ...v, [slot(target, id)]: imageId }));
    },
    cancel: () => setValues(saved),
    /** Envoie chaque photo modifiée. Lève l'erreur de la première route qui échoue. */
    async save(): Promise<void> {
      for (const key of changed) {
        const [target, id] = key.split(":") as [PhotoTarget, string];
        await apiFetch("PATCH", `${ROUTES[target]}/${id}`, { imageId: values[key] || null });
        setSaved((s) => ({ ...s, [key]: values[key] }));
      }
    },
  };
}

export type CatalogPhotos = ReturnType<typeof useCatalogPhotos>;
