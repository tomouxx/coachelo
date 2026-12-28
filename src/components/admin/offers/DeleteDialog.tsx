"use client";

import { useState } from "react";
import { ApiClientError, apiFetch } from "@/components/admin/api";
import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import { SAVED } from "@/components/admin/ui/StatusRegion";
import { useOffers } from "./context";
import { failureStatus } from "./form";

// Suppression d'une offre ou d'une formule (specs/05 §3.3, règles de
// suppression) : confirmation, puis « Masquer » proposé dans le même dialogue
// quand des réservations utilisent l'élément.

export interface DeleteTarget {
  title: string;
  path: string;
  onDeleted: () => void;
  /** Masque l'élément quand il ne peut pas être supprimé. */
  hide: () => Promise<void>;
}

export function useDeleteDialog() {
  const { notify } = useOffers();
  const [target, setTarget] = useState<DeleteTarget | null>(null);
  const [inUse, setInUse] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function close() {
    setTarget(null);
    setInUse(null);
  }

  async function confirm() {
    if (!target) return;
    setPending(true);
    try {
      if (inUse) {
        await target.hide();
      } else {
        await apiFetch("DELETE", target.path);
        target.onDeleted();
      }
      notify(SAVED);
      close();
    } catch (err) {
      if (!inUse && err instanceof ApiClientError && err.code === "CatalogItemInUse") {
        setInUse(err.message);
      } else {
        notify(failureStatus(err));
        close();
      }
    }
    setPending(false);
  }

  const dialog = (
    <ConfirmDialog
      open={target !== null}
      title={target?.title ?? ""}
      message={inUse ?? "La suppression est définitive."}
      confirmLabel={inUse ? "Masquer" : "Supprimer"}
      pending={pending}
      onConfirm={() => void confirm()}
      onCancel={close}
    />
  );

  return { ask: setTarget, dialog };
}
