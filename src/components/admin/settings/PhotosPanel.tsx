"use client";

import Link from "next/link";
import type { MediaView } from "@/app/api/admin/media/view";
import ImageField from "@/components/admin/fields/ImageField";
import Field from "@/components/admin/ui/Field";
import type { AdminFamily } from "@/lib/catalog/admin-views";
import type { SettingDef, SettingGroup } from "@/lib/settings/registry";
import SectionTitle from "./SectionTitle";
import SettingInput from "./SettingInput";
import { sectionHref, shownForFamily, shownForSetting } from "./sections";
import type { CatalogPhotos } from "./useCatalogPhotos";
import type { SettingsForm } from "./useSettingsForm";

// Onglet « Toutes les photos » de Contenu du site : chaque photo du site, page
// par page, avec celle qui s'affiche aujourd'hui, photos de fond comprises
// (specs/05 §6). Les photos des familles et des offres viennent du catalogue.

/** Deux photos par ligne dès que la place le permet. */
const GRID = "grid items-start gap-x-8 gap-y-10 md:grid-cols-2";

const PAGE_HREF: Partial<Record<SettingGroup, string>> = {
  Accueil: "/",
  "À propos": "/a-propos",
  Réservation: "/reservation",
};

export default function PhotosPanel({
  defs,
  form,
  families,
  catalog,
  library,
  onLibraryChange,
}: {
  defs: SettingDef[];
  form: SettingsForm;
  families: AdminFamily[];
  catalog: CatalogPhotos;
  library: MediaView[];
  onLibraryChange: (library: MediaView[]) => void;
}) {
  const images = defs.filter((d) => d.type === "image");
  const groups = [...new Set(images.map((d) => d.group))];
  const shownFamilies = families.filter((f) => f.kind === "FAMILY");

  const settingsOf = (group: SettingGroup) =>
    images
      .filter((d) => d.group === group)
      .map((d) => (
        <SettingInput
          key={d.key}
          def={d}
          idPrefix="photos"
          value={form.values[d.key] ?? ""}
          error={form.errors[d.key]}
          onChange={(v) => form.set(d.key, v)}
          library={library}
          onLibraryChange={onLibraryChange}
          shown={shownForSetting(d.key, form.values, library)}
          href={sectionHref(d.key)}
        />
      ));

  return (
    <div className="space-y-12">
      <p className="text-sm text-taupe">
        Chaque emplacement montre la photo que le visiteur voit aujourd&apos;hui. Remplace-la, puis enregistre en bas de
        l&apos;écran. Le logo se change dans{" "}
        <Link href="/admin/identite" className="font-medium text-terracotta-deep underline">
          Identité
        </Link>
        .
      </p>

      {groups.map((group) => (
        <section key={group} className="space-y-6">
          <SectionTitle title={`Page ${group}`} href={PAGE_HREF[group]} />
          <div className={GRID}>{settingsOf(group)}</div>
        </section>
      ))}

      {shownFamilies.length > 0 && (
        <section className="space-y-6">
          <SectionTitle title="Page Offres, photos de fond des familles" href="/offres" />
          <div className={GRID}>
          {shownFamilies.map((f) => (
            <Field
              key={f.id}
              id={`photos-family-${f.id}`}
              label={f.name}
              help={`Grande photo en haut de la page ${f.name}, et fond du bloc « ${f.name} » sur la page Offres. Sans photo, ce bloc reste en couleur unie.`}
              helpFirst
            >
              <ImageField
                id={`photos-family-${f.id}`}
                mode="photo"
                value={catalog.get("family", f.id)}
                onChange={(id) => catalog.set("family", f.id, id)}
                library={library}
                onLibraryChange={onLibraryChange}
                shown={shownForFamily(f.slug)}
                emptyText="Aucune photo : un fond neutre s'affiche"
              />
            </Field>
          ))}
          </div>
        </section>
      )}

      {shownFamilies.map((f) =>
        f.offers.length === 0 ? null : (
          <section key={f.id} className="space-y-6">
            <SectionTitle title={`Page ${f.name}, photos des offres`} href={`/offres/${f.slug}`} />
            <div className={GRID}>
            {f.offers.map((o) => (
              <Field
                key={o.id}
                id={`photos-offer-${o.id}`}
                label={o.name}
                help={`Photo à côté de l'offre « ${o.name} » sur la page de détail ${f.name}.`}
                helpFirst
              >
                <ImageField
                  id={`photos-offer-${o.id}`}
                  mode="photo"
                  value={catalog.get("offer", o.id)}
                  onChange={(id) => catalog.set("offer", o.id, id)}
                  library={library}
                  onLibraryChange={onLibraryChange}
                  emptyText="Aucune photo : un fond neutre s'affiche"
                />
              </Field>
            ))}
            </div>
          </section>
        ),
      )}
    </div>
  );
}
