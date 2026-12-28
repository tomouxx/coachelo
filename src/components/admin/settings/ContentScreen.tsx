"use client";

import { useState } from "react";
import type { MediaView } from "@/app/api/admin/media/view";
import SaveBar from "@/components/admin/ui/SaveBar";
import ScreenHeader from "@/components/admin/ui/ScreenHeader";
import StatusRegion from "@/components/admin/ui/StatusRegion";
import Tabs, { syncTabInUrl, tabIds, tabSlug, type Tab } from "@/components/admin/ui/Tabs";
import type { SettingDef, Settings } from "@/lib/settings/registry";
import SettingInput from "./SettingInput";
import { useSettingsForm } from "./useSettingsForm";

// Écran Contenu du site : un onglet par groupe du registre (specs/05 §6).

export default function ContentScreen({
  defs,
  values,
  library: initialLibrary,
  initialTab,
}: {
  defs: SettingDef[];
  values: Settings;
  library: MediaView[];
  initialTab?: string;
}) {
  const form = useSettingsForm(values);
  const [library, setLibrary] = useState(initialLibrary);
  const tabs: Tab[] = [...new Set(defs.map((d) => d.group))].map((g) => ({ slug: tabSlug(g), label: g }));
  const [active, setActive] = useState(tabs.some((t) => t.slug === initialTab) ? initialTab! : tabs[0]?.slug);

  function select(slug: string) {
    setActive(slug);
    syncTabInUrl(slug);
  }

  const visible = defs.filter((d) => tabSlug(d.group) === active);
  const ids = tabIds("contenu", active ?? "");

  return (
    <div className="max-w-3xl">
      <ScreenHeader title="Contenu du site" intro="Les textes et les photos de chaque page, onglet par onglet." />
      <Tabs prefix="contenu" tabs={tabs} active={active ?? ""} onSelect={select} label="Pages du site" />

      <section id={ids.panel} role="tabpanel" aria-labelledby={ids.tab} className="mt-6 space-y-6 rounded-card bg-ivory p-6 shadow-card sm:p-8">
        {visible.map((d) => (
          <SettingInput
            key={d.key}
            def={d}
            value={form.values[d.key] ?? ""}
            error={form.errors[d.key]}
            onChange={(v) => form.set(d.key, v)}
            library={library}
            onLibraryChange={setLibrary}
          />
        ))}
      </section>

      <StatusRegion status={form.status} className="mt-4" />
      <SaveBar dirty={form.dirty} pending={form.pending} onSave={() => form.save()} onCancel={form.cancel} />
    </div>
  );
}
