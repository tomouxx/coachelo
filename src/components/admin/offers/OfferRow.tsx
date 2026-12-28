"use client";

import { Eye, EyeOff, ImageIcon, Pencil } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "@/components/admin/api";
import MediaThumb from "@/components/admin/ui/MediaThumb";
import MoveButtons from "@/components/admin/ui/MoveButtons";
import { SAVED } from "@/components/admin/ui/StatusRegion";
import type { AdminOffer } from "@/lib/catalog/admin-views";
import { currentPrice } from "@/lib/catalog/pricing";
import { featuredOf, useOffers, type OrderItem } from "./context";
import { failureStatus } from "./form";

// Ligne d'une offre (specs/05 §3.1) : vignette, nom, prix de la formule mise
// en avant, ordre, « Modifier », « Masquer » ou « Afficher ».

export default function OfferRow({
  offer,
  canUp,
  canDown,
  onEdit,
}: {
  offer: AdminOffer;
  canUp: boolean;
  canDown: boolean;
  onEdit: () => void;
}) {
  const { pricing, notify, replaceOffer, applyOrder } = useOffers();
  const [pending, setPending] = useState(false);
  const featured = featuredOf(offer);
  const price = featured ? currentPrice(featured, pricing) : null;

  async function run(action: () => Promise<void>) {
    setPending(true);
    try {
      await action();
      notify(SAVED);
    } catch (err) {
      notify(failureStatus(err));
    }
    setPending(false);
  }

  const move = (direction: "up" | "down") =>
    run(async () => {
      applyOrder("offer", await apiFetch<OrderItem[]>("POST", "/api/admin/catalog/reorder", { kind: "offer", id: offer.id, direction }));
    });

  const toggle = () =>
    run(async () => {
      replaceOffer(await apiFetch<AdminOffer>("PATCH", `/api/admin/offers/${offer.id}`, { visible: !offer.visible }));
    });

  return (
    <li className={`flex flex-wrap items-center gap-4 px-5 py-3 ${offer.visible ? "" : "bg-nude/40"}`}>
      <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-field border border-line bg-nude">
        {offer.imageId ? (
          <MediaThumb src={`/media/${offer.imageId}`} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImageIcon aria-hidden className="h-5 w-5 text-taupe" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`font-medium ${offer.visible ? "text-ink" : "text-taupe"}`}>
          {offer.name}
          {!offer.visible && <span className="ml-2 text-xs uppercase tracking-wide text-taupe">masquée</span>}
        </p>
        <p className="text-sm text-taupe">
          {price ? (
            <>
              <span className="font-semibold text-ink">{price.text}</span>
              {price.unit && ` ${price.unit}`}
              {featured && ` · ${featured.label}`}
            </>
          ) : (
            "Aucune formule"
          )}
        </p>
      </div>
      <div className={`flex flex-wrap items-center gap-2 ${pending ? "pointer-events-none opacity-60" : ""}`}>
        <MoveButtons label={offer.name} canUp={canUp} canDown={canDown} onMove={(d) => void move(d)} />
        <button type="button" onClick={onEdit} className="inline-flex min-h-9 items-center gap-1 rounded-field px-3 text-sm font-medium text-ink hover:bg-nude">
          <Pencil aria-hidden className="h-4 w-4" />
          Modifier
        </button>
        <button type="button" onClick={() => void toggle()} className="inline-flex min-h-9 items-center gap-1 rounded-field px-3 text-sm font-medium text-ink hover:bg-nude">
          {offer.visible ? <EyeOff aria-hidden className="h-4 w-4" /> : <Eye aria-hidden className="h-4 w-4" />}
          {offer.visible ? "Masquer" : "Afficher"}
        </button>
      </div>
    </li>
  );
}
