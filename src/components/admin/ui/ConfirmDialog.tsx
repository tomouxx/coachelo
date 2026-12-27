"use client";

import { useEffect, useRef } from "react";

// Confirmation d'une suppression, sans window.confirm (specs/05 §1.2).

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Supprimer",
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="w-[min(28rem,calc(100vw-2rem))] rounded-card bg-ivory p-6 text-ink shadow-card backdrop:bg-ink/40"
    >
      <h2 id="confirm-title" className="type-h4">
        {title}
      </h2>
      <p className="mt-3 text-sm">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" className="btn-secondary-light" onClick={onCancel} disabled={pending}>
          Annuler
        </button>
        <button type="button" className="btn-primary" onClick={onConfirm} disabled={pending}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
