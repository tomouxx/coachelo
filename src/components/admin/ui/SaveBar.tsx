"use client";

import { useEffect } from "react";

// Barre des modifications en attente et garde de sortie (specs/05 §1.2).

/** Pose un `beforeunload` tant que des modifications sont en attente. */
export function useUnsavedGuard(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);
}

export default function SaveBar({
  dirty,
  pending,
  onSave,
  onCancel,
}: {
  dirty: boolean;
  pending: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  useUnsavedGuard(dirty);
  if (!dirty) return null;
  return (
    <div className="sticky bottom-4 z-20 mt-8 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-ivory px-5 py-3 shadow-card">
      <p className="text-sm font-medium text-ink">Modifications non enregistrées</p>
      <div className="flex gap-3">
        <button type="button" className="btn-secondary-light" onClick={onCancel} disabled={pending}>
          Annuler
        </button>
        <button type="button" className="btn-primary" onClick={onSave} disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </div>
  );
}
