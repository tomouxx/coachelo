"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { BookingView } from "@/app/api/admin/bookings/view";
import { apiFetch, errorMessage } from "@/components/admin/api";
import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import Field from "@/components/admin/ui/Field";
import SaveBar from "@/components/admin/ui/SaveBar";
import StatusRegion, { SAVED, type Status } from "@/components/admin/ui/StatusRegion";
import { formatPrice } from "@/lib/catalog/pricing";
import type { BookingStatus } from "@/lib/catalog/types";
import { formatInstant, formatSlot, STATUS_LABELS, STATUSES, TIER_LABELS } from "./format";

// Détail d'une réservation : coordonnées, demande, statut et notes (specs/05 §5.1).

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
      <dt className="text-sm text-taupe">{label}</dt>
      <dd className="whitespace-pre-line break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

export default function BookingDetail({
  booking,
  onSaved,
  onDeleted,
}: {
  booking: BookingView;
  onSaved: (b: BookingView) => void;
  onDeleted: (id: string) => void;
}) {
  const [status, setStatus] = useState<BookingStatus>(booking.status);
  const [notes, setNotes] = useState(booking.notes ?? "");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<Status>(null);
  const [confirming, setConfirming] = useState(false);
  const dirty = status !== booking.status || notes !== (booking.notes ?? "");

  function reset() {
    setStatus(booking.status);
    setNotes(booking.notes ?? "");
  }

  async function save() {
    setPending(true);
    setMessage(null);
    try {
      const saved = await apiFetch<BookingView>("PATCH", `/api/admin/bookings/${booking.id}`, { status, notes });
      setStatus(saved.status);
      setNotes(saved.notes ?? "");
      onSaved(saved);
      setMessage(SAVED);
    } catch (err) {
      setMessage({ tone: "error", text: errorMessage(err) });
    }
    setPending(false);
  }

  async function remove() {
    setPending(true);
    try {
      await apiFetch("DELETE", `/api/admin/bookings/${booking.id}`);
      setConfirming(false);
      onDeleted(booking.id);
      return;
    } catch (err) {
      setMessage({ tone: "error", text: errorMessage(err) });
    }
    setConfirming(false);
    setPending(false);
  }

  const name = `${booking.firstName} ${booking.lastName}`.trim();
  const price = booking.priceCents === null ? booking.priceText : formatPrice(booking.priceCents);

  return (
    <section aria-labelledby="booking-title" className="rounded-card bg-ivory p-6 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="booking-title" className="type-h4 text-ink">
          {name}
        </h2>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex items-center gap-2 rounded-field px-3 py-2 text-sm text-terracotta-deep hover:bg-nude"
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Supprimer
        </button>
      </div>

      <dl className="mt-4 space-y-3">
        {booking.kind === "SLOT" && booking.day !== null && booking.startMin !== null && (
          <Row label="Rendez-vous">{formatSlot(booking.day, booking.startMin, booking.durationMin)}</Row>
        )}
        <Row label="Offre">{booking.offerName}</Row>
        <Row label="Formule">{booking.formulaLabel}</Row>
        <Row label="Prix retenu">
          {price} · {TIER_LABELS[booking.priceTier]}
        </Row>
        <Row label="E-mail">
          <a href={`mailto:${booking.email}`} className="underline underline-offset-2">
            {booking.email}
          </a>
        </Row>
        <Row label="Téléphone">
          <a href={`tel:${booking.phone.replace(/\s/g, "")}`} className="underline underline-offset-2">
            {booking.phone}
          </a>
        </Row>
        {booking.goal && <Row label="Objectif">{booking.goal}</Row>}
        {booking.message && <Row label="Message">{booking.message}</Row>}
        <Row label="Reçue le">{formatInstant(booking.createdAt)}</Row>
      </dl>

      <div className="mt-6 space-y-4 border-t border-line pt-6">
        <Field id="booking-status" label="Statut">
          <select
            id="booking-status"
            className="field"
            value={status}
            onChange={(e) => setStatus(e.target.value as BookingStatus)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="booking-notes" label="Notes" help="Visibles seulement dans le back-office." count={{ length: notes.length, max: 5000 }}>
          <textarea
            id="booking-notes"
            className="field min-h-28"
            value={notes}
            maxLength={5000}
            onChange={(e) => setNotes(e.target.value)}
            aria-describedby="booking-notes-help"
          />
        </Field>
        <StatusRegion status={message} />
      </div>

      <SaveBar dirty={dirty} pending={pending} onSave={save} onCancel={reset} />
      <ConfirmDialog
        open={confirming}
        title="Supprimer cette réservation ?"
        message="La réservation est effacée et son créneau redevient libre. Pour garder une trace, passe-la plutôt en « Annulée »."
        pending={pending}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </section>
  );
}
