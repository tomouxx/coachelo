"use client";

import { useState, type MouseEvent } from "react";
import { OfferCard } from "@/components/offers/OfferCard";
import type { PlaceLabels } from "@/components/offers/actions";
import type { AdminFamily } from "@/lib/catalog/admin-views";
import { addDays, formatDay, isDay } from "@/lib/time/zurich";
import { previewFamilies, type Drafts } from "./rows";

// Aperçu sur le site des deux périodes (specs/05 §4.5) : les cartes publiques
// `OfferCard` (specs/03 §3), rendues avec les valeurs en cours de saisie.

/** Un lien de l'aperçu ne quitte pas l'écran ; le détail repliable reste utilisable. */
function stayOnScreen(e: MouseEvent) {
  if ((e.target as HTMLElement).closest("a")) e.preventDefault();
}

export default function OfferPreview({
  families,
  drafts,
  launchUntil,
  places,
}: {
  families: AdminFamily[];
  drafts: Drafts;
  launchUntil: string;
  places: PlaceLabels;
}) {
  const [period, setPeriod] = useState<"launch" | "full">("launch");
  const valid = isDay(launchUntil);
  const after = valid ? addDays(launchUntil, 1) : "";
  const pricing = { launchUntil, today: period === "launch" && valid ? launchUntil : after || "9999-12-31" };
  const preview = previewFamilies(families, drafts);

  const tab = (value: "launch" | "full", label: string) => (
    <button
      type="button"
      aria-pressed={period === value}
      onClick={() => setPeriod(value)}
      className={`rounded-full px-4 py-2 text-sm font-medium ${period === value ? "bg-ink text-ivory" : "border border-line text-ink hover:bg-nude"}`}
    >
      {label}
    </button>
  );

  return (
    <section aria-labelledby="preview-title" className="rounded-card border border-line bg-nude/60 p-6 shadow-card">
      <h2 id="preview-title" className="type-h4 text-ink">Aperçu sur le site</h2>
      {valid ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {tab("launch", `Jusqu'au ${formatDay(launchUntil, "short")}`)}
          {tab("full", `À partir du ${formatDay(after, "short")}`)}
        </div>
      ) : (
        <p className="mt-2 text-sm text-taupe">Sans date de fin, le tarif plein s&apos;applique.</p>
      )}
      <div className="mt-6 space-y-8" onClickCapture={stayOnScreen}>
        {preview.map((family) => (
          <div key={family.id}>
            <h3 className="type-label text-taupe">{family.name}</h3>
            <div className="mt-3 grid gap-4">
              {family.offers.map((offer) => (
                <OfferCard key={offer.id} offer={offer} pricing={pricing} places={places} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
