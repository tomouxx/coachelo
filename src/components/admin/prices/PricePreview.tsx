"use client";

import { useState } from "react";
import type { AdminFamily } from "@/lib/catalog/admin-views";
import { currentPrice, type DisplayPrice } from "@/lib/catalog/pricing";
import { addDays, formatDay, isDay } from "@/lib/time/zurich";
import { previewInput, type Drafts } from "./rows";

// Aperçu sur le site des deux périodes (specs/05 §4.5), à partir des valeurs
// en cours de saisie. Rendu provisoire des cartes tant que OfferCard (U6)
// n'existe pas : prix en grand, prix barré, mention de lancement.

function PriceLine({ price, big }: { price: DisplayPrice; big?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={big ? "font-display text-2xl text-ink" : "font-medium text-ink"}>{price.text}</span>
      {price.unit && <span className="text-sm text-taupe">{price.unit}</span>}
      {price.strikeText && <s className="text-sm text-taupe">{price.strikeText}</s>}
    </span>
  );
}

export default function PricePreview({ families, drafts, launchUntil }: { families: AdminFamily[]; drafts: Drafts; launchUntil: string }) {
  const [period, setPeriod] = useState<"launch" | "full">("launch");
  const valid = isDay(launchUntil);
  const after = valid ? addDays(launchUntil, 1) : "";
  const ctx = { launchUntil, today: period === "launch" && valid ? launchUntil : after || "9999-12-31" };

  const visibleFamilies = families
    .filter((f) => f.visible)
    .map((f) => ({
      ...f,
      offers: f.offers
        .filter((o) => o.visible)
        .map((o) => ({ ...o, rows: o.formulas.map((x) => ({ f: x, input: previewInput(drafts[x.id]) })).filter((r) => r.input.visible) }))
        .filter((o) => o.rows.length > 0),
    }))
    .filter((f) => f.offers.length > 0);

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
    <section aria-labelledby="preview-title" className="rounded-card border border-line bg-ivory p-6 shadow-card">
      <h2 id="preview-title" className="type-h4 text-ink">Aperçu sur le site</h2>
      {valid ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {tab("launch", `Jusqu'au ${formatDay(launchUntil, "short")}`)}
          {tab("full", `À partir du ${formatDay(after, "short")}`)}
        </div>
      ) : (
        <p className="mt-2 text-sm text-taupe">Sans date de fin, le tarif plein s&apos;applique.</p>
      )}
      <div className="mt-6 space-y-6">
        {visibleFamilies.map((family) => (
          <div key={family.id}>
            <h3 className="type-label text-taupe">{family.name}</h3>
            <div className="mt-3 grid gap-3">
              {family.offers.map((offer) => {
                const featured = offer.rows.find((r) => r.f.id === offer.featuredFormulaId) ?? offer.rows[0];
                const price = currentPrice(featured.input, ctx);
                return (
                  <article key={offer.id} className="rounded-field bg-nude p-4">
                    <p className="font-medium text-ink">{offer.name}</p>
                    <div className="mt-1">
                      <PriceLine price={price} big />
                    </div>
                    <p className="text-sm text-taupe">
                      {drafts[featured.f.id].label}
                      {featured.f.detail && ` · ${featured.f.detail}`}
                    </p>
                    {price.launchUntil && (
                      <p className="mt-1 text-xs text-terracotta-deep">Tarif de lancement jusqu&apos;au {formatDay(price.launchUntil, "short")}</p>
                    )}
                    {offer.rows.length > 1 && (
                      <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
                        {offer.rows.map((r) => (
                          <li key={r.f.id} className="flex flex-wrap justify-between gap-2">
                            <span className="text-ink">{drafts[r.f.id].label}</span>
                            <PriceLine price={currentPrice(r.input, ctx)} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
