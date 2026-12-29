"use client";

import { useState } from "react";
import type { MediaView } from "@/app/api/admin/media/view";
import { errorMessage } from "@/components/admin/api";
import SaveBar from "@/components/admin/ui/SaveBar";
import ScreenHeader from "@/components/admin/ui/ScreenHeader";
import StatusRegion, { SAVED, type Status } from "@/components/admin/ui/StatusRegion";
import Tabs, { syncTabInUrl, tabIds, tabSlug, type Tab } from "@/components/admin/ui/Tabs";
import type { AdminFamily } from "@/lib/catalog/admin-views";
import type { SettingDef, Settings } from "@/lib/settings/registry";
import PhotosPanel from "./PhotosPanel";
import SectionTitle from "./SectionTitle";
import SettingInput from "./SettingInput";
import { shownForSetting, toSections } from "./sections";
import { useCatalogPhotos } from "./useCatalogPhotos";
import { useSettingsForm } from "./useSettingsForm";

// Écran Contenu du site : un onglet par groupe du registre, chaque onglet
// rangé par partie du site, et un onglet qui réunit toutes les photos
// (specs/05 §6).

const PHOTOS_TAB: Tab = { slug: "toutes-les-photos", label: "Toutes les photos" };

export default function ContentScreen({
  defs,
  values,
  library: initialLibrary,
  families,
  initialTab,
}: {
  defs: SettingDef[];
  values: Settings;
  library: MediaView[];
  families: AdminFamily[];
  initialTab?: string;
}) {
  const form = useSettingsForm(values);
  const catalog = useCatalogPhotos(families);
  const [library, setLibrary] = useState(initialLibrary);
  const [catalogStatus, setCatalogStatus] = useState<Status>(null);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const tabs: Tab[] = [...[...new Set(defs.map((d) => d.group))].map((g) => ({ slug: tabSlug(g), label: g })), PHOTOS_TAB];
  const [active, setActive] = useState(tabs.some((t) => t.slug === initialTab) ? initialTab! : tabs[0]?.slug);

  function select(slug: string) {
    setActive(slug);
    syncTabInUrl(slug);
  }

  async function save() {
    setCatalogStatus(null);
    if (catalog.dirty) {
      setSavingCatalog(true);
      try {
        await catalog.save();
      } catch (err) {
        setCatalogStatus({ tone: "error", text: errorMessage(err) });
        setSavingCatalog(false);
        return;
      }
      setSavingCatalog(false);
      // Rien d'autre à envoyer : l'état vient des photos du catalogue.
      if (!form.dirty) {
        setCatalogStatus(SAVED);
        return;
      }
    }
    await form.save();
  }

  function cancel() {
    catalog.cancel();
    form.cancel();
    setCatalogStatus(null);
  }

  const sections = toSections(defs.filter((d) => tabSlug(d.group) === active));
  const ids = tabIds("contenu", active ?? "");

  return (
    <div className="max-w-4xl">
      <ScreenHeader title="Contenu du site" intro="Les textes et les photos de chaque page, onglet par onglet." />
      <Tabs prefix="contenu" tabs={tabs} active={active ?? ""} onSelect={select} label="Pages du site" />

      <section id={ids.panel} role="tabpanel" aria-labelledby={ids.tab} className="mt-6 rounded-card bg-ivory p-6 shadow-card sm:p-8">
        {active === PHOTOS_TAB.slug ? (
          <PhotosPanel defs={defs} form={form} families={families} catalog={catalog} library={library} onLibraryChange={setLibrary} />
        ) : (
          <div className="space-y-12">
            {sections.map((section, i) => (
              <div key={section.title || `sans-titre-${i}`} className="space-y-6">
                {section.title && <SectionTitle title={section.title} href={section.href} />}
                {section.fields.map(({ def, label }) => (
                  <SettingInput
                    key={def.key}
                    def={def}
                    label={section.title ? label : undefined}
                    value={form.values[def.key] ?? ""}
                    error={form.errors[def.key]}
                    onChange={(v) => form.set(def.key, v)}
                    library={library}
                    onLibraryChange={setLibrary}
                    shown={def.type === "image" ? shownForSetting(def.key, form.values, library) : undefined}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </section>

      <StatusRegion status={catalogStatus ?? form.status} className="mt-4" />
      <SaveBar dirty={form.dirty || catalog.dirty} pending={form.pending || savingCatalog} onSave={() => void save()} onCancel={cancel} />
    </div>
  );
}
