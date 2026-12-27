import type { BookingStatus } from "@/lib/catalog/types";
import { STATUS_LABELS } from "./format";

// Pastille du statut d'une réservation, partagée par l'écran et le tableau de bord.

const TONES: Record<BookingStatus, string> = {
  PENDING: "bg-nude text-terracotta-deep",
  CONFIRMED: "bg-sage/30 text-ink",
  CANCELLED: "bg-line/60 text-taupe",
  COMPLETED: "bg-ink/10 text-ink",
  NO_SHOW: "bg-line/60 text-taupe",
};

export default function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={`inline-block shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
