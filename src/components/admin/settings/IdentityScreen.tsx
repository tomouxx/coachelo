"use client";

import { useState, type ReactNode } from "react";
import type { MediaView } from "@/app/api/admin/media/view";
import MediaThumb from "@/components/admin/ui/MediaThumb";
import SaveBar from "@/components/admin/ui/SaveBar";
import ScreenHeader from "@/components/admin/ui/ScreenHeader";
import StatusRegion from "@/components/admin/ui/StatusRegion";
import { HeaderView } from "@/components/site/HeaderView";
import { buildNav } from "@/components/site/nav";
import type { SettingDef, Settings } from "@/lib/settings/registry";
import SettingInput from "./SettingInput";
import { useSettingsForm } from "./useSettingsForm";

// Écran Identité (specs/05 §6) : logo, intitulé, lieux, coordonnées, aperçu.

const EMPTY_TITLE = "L'intitulé ne peut pas être vide.";

const SECTIONS: { title: string; prefix: string[]; grid?: boolean }[] = [
  { title: "Logo", prefix: ["brand.logo"] },
  { title: "Intitulé", prefix: ["brand.name", "brand.title", "brand.credential"] },
  { title: "Lieux", prefix: ["places."], grid: true },
  { title: "Coordonnées", prefix: ["contact."], grid: true },
];

function matches(key: string, prefixes: string[]): boolean {
  return prefixes.some((p) => (p.endsWith(".") ? key.startsWith(p) : key === p));
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`identite-${title}`} className="rounded-card bg-ivory p-6 shadow-card sm:p-8">
      <h2 id={`identite-${title}`} className="type-h4 mb-6 text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function IdentityScreen({
  defs,
  values,
  library: initialLibrary,
  blogEnabled,
}: {
  defs: SettingDef[];
  values: Settings;
  library: MediaView[];
  blogEnabled: boolean;
}) {
  const form = useSettingsForm(values);
  const [library, setLibrary] = useState(initialLibrary);
  const v = form.values;
  const logo = library.find((m) => m.id === v["brand.logo"]) ?? null;

  function save() {
    void form.save((current): Record<string, string> =>
      (current["brand.title"] ?? "").trim() === "" ? { "brand.title": EMPTY_TITLE } : {},
    );
  }

  function input(d: SettingDef) {
    const contactHelp = d.key.startsWith("contact.") && (v[d.key] ?? "") !== "" ? "" : undefined;
    return (
      <SettingInput
        key={d.key}
        def={d}
        value={v[d.key] ?? ""}
        error={form.errors[d.key]}
        onChange={(value) => form.set(d.key, value)}
        library={library}
        onLibraryChange={setLibrary}
        imageMode="logo"
        help={contactHelp}
      />
    );
  }

  return (
    <div>
      <div className="min-w-0 max-w-3xl">
        <ScreenHeader title="Identité" intro="Ton logo, ton intitulé et tes coordonnées, partout sur le site." />
        <aside className="mb-6">
          <div className="rounded-card bg-ivory p-6 shadow-card">
            <h2 className="mb-4 text-sm font-medium text-ink">Aperçu de l&apos;en-tête</h2>
            <div className="overflow-x-auto rounded-field border border-line" role="group" aria-label="Aperçu de l'en-tête">
              <div inert className="min-w-[64rem]">
                <HeaderView
                  name={v["brand.name"] || "Ton nom"}
                  title={v["brand.title"] ?? ""}
                  logo={logo ? <MediaThumb src={logo.url} alt={v["brand.name"] ?? ""} className="h-10 w-auto" /> : null}
                  nav={buildNav({ "feature.blog": blogEnabled ? "true" : "false" })}
                  sticky={false}
                />
              </div>
            </div>
            <p className="mt-4 text-sm text-taupe">Cet en-tête s&apos;affiche en haut de toutes les pages publiques.</p>
          </div>
        </aside>
        <div className="space-y-6">
          {SECTIONS.map((s) => (
            <Card key={s.title} title={s.title}>
              <div className={s.grid ? "grid gap-6 sm:grid-cols-2" : "space-y-6"}>
                {defs.filter((d) => matches(d.key, s.prefix)).map(input)}
              </div>
            </Card>
          ))}
        </div>
        <StatusRegion status={form.status} className="mt-4" />
        <SaveBar dirty={form.dirty} pending={form.pending} onSave={save} onCancel={form.cancel} />
      </div>
    </div>
  );
}
