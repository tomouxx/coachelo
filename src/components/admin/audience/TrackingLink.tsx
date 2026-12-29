"use client";

import { useState } from "react";
import { pageLabel, trackingUrl } from "@/lib/audience/model";

// Fabrique l'adresse à coller dans une publicité ou une bio (specs/05 §5.5) :
// la provenance et la campagne s'afficheront ensuite dans l'écran Audience.

const SOURCES = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "google", label: "Google" },
  { value: "newsletter", label: "Newsletter" },
  { value: "flyer", label: "Flyer ou QR code" },
];

const PAGES = ["/reservation", "/", "/offres", "/offres/sport", "/offres/nutrition", "/offres/hybride", "/contact", "/a-propos"];

export default function TrackingLink({ siteUrl }: { siteUrl: string }) {
  const [source, setSource] = useState(SOURCES[0].value);
  const [campaign, setCampaign] = useState("");
  const [path, setPath] = useState(PAGES[0]);
  const [copied, setCopied] = useState(false);
  const url = trackingUrl(siteUrl, { path, source, campaign });

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  const change = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setCopied(false);
  };

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm text-ink">
          <span className="mb-1 block font-medium">Où sera le lien</span>
          <select className="field" value={source} onChange={(e) => change(setSource)(e.target.value)}>
            {SOURCES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-ink">
          <span className="mb-1 block font-medium">Nom de la campagne</span>
          <input
            className="field"
            value={campaign}
            maxLength={60}
            placeholder="rentree-janvier"
            onChange={(e) => change(setCampaign)(e.target.value)}
          />
        </label>
        <label className="block text-sm text-ink">
          <span className="mb-1 block font-medium">Page d&apos;arrivée</span>
          <select className="field" value={path} onChange={(e) => change(setPath)(e.target.value)}>
            {PAGES.map((p) => (
              <option key={p} value={p}>{pageLabel(p)}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input
          className="field min-w-[min(100%,18rem)] flex-1 font-mono text-sm"
          readOnly
          value={url}
          aria-label="Lien de suivi"
          onFocus={(e) => e.currentTarget.select()}
        />
        <button type="button" className="btn-secondary-light" onClick={copy}>
          Copier le lien
        </button>
        <span role="status" className="text-sm text-taupe">{copied ? "Lien copié." : ""}</span>
      </div>
    </div>
  );
}
