"use client";

import { useRef, useState } from "react";
import type { BookingView } from "@/app/api/admin/bookings/view";
import { apiFetch, errorMessage } from "@/components/admin/api";
import ScreenHeader from "@/components/admin/settings/ScreenHeader";
import Tabs, { tabIds } from "@/components/admin/settings/Tabs";
import StatusRegion, { type Status } from "@/components/admin/ui/StatusRegion";
import type { BookingKind, BookingStatus } from "@/lib/catalog/types";
import BookingDetail from "./BookingDetail";
import StatusBadge from "./StatusBadge";
import { BOOKING_TABS, bookingsQueryString, type BookingFiltersState } from "./filters";
import { formatInstant, formatSlot, isPeriod, PERIODS, STATUS_LABELS, STATUSES } from "./format";

// Écran Réservations : onglets Rendez-vous et Demandes, filtres, détail (specs/05 §5.1).

function syncUrl(f: BookingFiltersState): void {
  const url = new URL(window.location.href);
  url.searchParams.set("onglet", f.tab);
  for (const [key, value] of [["statut", f.status], ["periode", f.period]] as const) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  window.history.replaceState(null, "", url);
}

function when(b: BookingView): string {
  if (b.kind === "SLOT" && b.day !== null && b.startMin !== null) return formatSlot(b.day, b.startMin, null);
  return `Reçue le ${formatInstant(b.createdAt)}`;
}

export default function BookingsScreen({
  initial,
  initialFilters,
  initialPending,
  today,
}: {
  initial: BookingView[];
  initialFilters: BookingFiltersState;
  initialPending: Record<BookingKind, number>;
  today: string;
}) {
  const [filters, setFilters] = useState(initialFilters);
  const [pendingCount, setPendingCount] = useState(initialPending);
  const latest = useRef(0);
  const [bookings, setBookings] = useState(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const selected = bookings.find((b) => b.id === selectedId) ?? null;
  const ids = tabIds("reservations", filters.tab);

  async function apply(next: BookingFiltersState) {
    setFilters(next);
    syncUrl(next);
    setLoading(true);
    setStatus(null);
    const request = ++latest.current;
    try {
      const list = await apiFetch<BookingView[]>("GET", `/api/admin/bookings?${bookingsQueryString(next, today)}`);
      if (request !== latest.current) return;
      setBookings(list);
      setSelectedId(null);
    } catch (err) {
      if (request !== latest.current) return;
      setStatus({ tone: "error", text: errorMessage(err) });
    }
    setLoading(false);
  }

  /** Tient à jour le nombre de réservations en attente affiché dans les onglets. */
  function countPending(before: BookingView | undefined, after: BookingView | null) {
    const delta = (b: BookingView | null | undefined, sign: number) =>
      b && b.status === "PENDING" ? { kind: b.kind, sign } : null;
    for (const change of [delta(before, -1), delta(after, 1)]) {
      if (change) setPendingCount((c) => ({ ...c, [change.kind]: c[change.kind] + change.sign }));
    }
  }

  function onSaved(saved: BookingView) {
    countPending(bookings.find((b) => b.id === saved.id), saved);
    setBookings((list) => list.map((b) => (b.id === saved.id ? saved : b)));
  }

  function onDeleted(id: string) {
    countPending(bookings.find((b) => b.id === id), null);
    setBookings((list) => list.filter((b) => b.id !== id));
    setSelectedId(null);
    setStatus({ tone: "success", text: "Réservation supprimée" });
  }

  const tabs = BOOKING_TABS.map((t) => ({
    slug: t.slug,
    label: pendingCount[t.kind] > 0 ? `${t.label} (${pendingCount[t.kind]} en attente)` : t.label,
  }));

  return (
    <div className="max-w-6xl">
      <ScreenHeader title="Réservations" intro="Les rendez-vous pris sur un créneau et les demandes à recontacter." />
      <Tabs prefix="reservations" tabs={tabs} active={filters.tab} onSelect={(tab) => apply({ ...filters, tab })} label="Réservations" />

      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label className="space-y-1 text-sm">
          <span className="block font-medium text-ink">Statut</span>
          <select
            className="field"
            value={filters.status}
            onChange={(e) => apply({ ...filters, status: e.target.value as BookingStatus | "" })}
          >
            <option value="">Tous les statuts</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium text-ink">Période</span>
          <select
            className="field"
            value={filters.period}
            onChange={(e) => apply({ ...filters, period: isPeriod(e.target.value) ? e.target.value : "" })}
          >
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <StatusRegion status={loading ? { tone: "success", text: "Chargement…" } : status} />
      </div>

      <div id={ids.panel} role="tabpanel" aria-labelledby={ids.tab} className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <ul className="divide-y divide-line self-start rounded-card border border-line bg-ivory">
          {bookings.length === 0 && <li className="px-4 py-10 text-center text-taupe">Aucune réservation pour ces filtres.</li>}
          {bookings.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => setSelectedId(b.id)}
                aria-current={b.id === selectedId ? "true" : undefined}
                className={`flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-nude/50 ${
                  b.id === selectedId ? "bg-nude/60" : ""
                }`}
              >
                <span className="min-w-0">
                  <span className="block font-medium text-ink">
                    {b.firstName} {b.lastName}
                  </span>
                  <span className="block text-sm text-taupe">
                    {b.offerName} · {b.formulaLabel}
                  </span>
                  <span className="block text-sm text-taupe">{when(b)}</span>
                </span>
                <StatusBadge status={b.status} />
              </button>
            </li>
          ))}
        </ul>

        {selected ? (
          <BookingDetail
            key={selected.id}
            booking={selected}
            onSaved={onSaved}
            onDeleted={onDeleted}
          />
        ) : (
          <p className="hidden self-start rounded-card border border-dashed border-line p-6 text-sm text-taupe lg:block">
            Choisis une réservation pour voir son détail.
          </p>
        )}
      </div>
    </div>
  );
}
