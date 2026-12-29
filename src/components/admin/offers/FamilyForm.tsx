"use client";

import { apiFetch } from "@/components/admin/api";
import ImageField from "@/components/admin/fields/ImageField";
import { shownForFamily } from "@/components/admin/settings/sections";
import Field, { describedBy } from "@/components/admin/ui/Field";
import SaveBar from "@/components/admin/ui/SaveBar";
import { SAVED } from "@/components/admin/ui/StatusRegion";
import type { AdminFamily, AdminFamilyFields } from "@/lib/catalog/admin-views";
import { currentPrice } from "@/lib/catalog/pricing";
import type { FamilyAccent } from "@/lib/catalog/types";
import { useOffers } from "./context";
import { failureStatus, fieldErrors, focusFirst, inputClass, textareaClass, useDraft } from "./form";

// Réglages d'une famille (specs/05 §3.2) : nom, accroche, couleur, photo, prix d'appel.

const ACCENTS: { value: FamilyAccent; label: string; swatch: string }[] = [
  { value: "dark", label: "Sombre", swatch: "bg-ink" },
  { value: "sage", label: "Sauge", swatch: "bg-sage" },
  { value: "rose", label: "Rose", swatch: "bg-rose" },
];

function draftOf(f: AdminFamilyFields) {
  return {
    name: f.name,
    tagline: f.tagline,
    accent: f.accent,
    imageId: f.imageId ?? "",
    entryFormulaId: f.entryFormulaId ?? "",
  };
}

export default function FamilyForm({ family }: { family: AdminFamily }) {
  const { notify, replaceFamily, library, setLibrary, pricing } = useOffers();
  const form = useDraft(draftOf(family));
  const { values: v, errors } = form;
  const prefix = `family-${family.id}`;
  const choices = family.offers.flatMap((o) =>
    o.formulas.filter((f) => f.visible).map((f) => ({ id: f.id, label: `${o.name} · ${f.label} · ${currentPrice(f, pricing).text}` })),
  );

  async function save() {
    form.setPending(true);
    try {
      const saved = await apiFetch<AdminFamilyFields>("PATCH", `/api/admin/families/${family.id}`, {
        ...v,
        imageId: v.imageId || null,
        entryFormulaId: v.entryFormulaId || null,
      });
      replaceFamily(saved);
      form.commit(draftOf(saved));
      notify(SAVED);
    } catch (err) {
      const fields = fieldErrors(err);
      form.setErrors(fields);
      notify(failureStatus(err));
      focusFirst(prefix, fields);
    }
    form.setPending(false);
  }

  return (
    <div className="mt-4 space-y-5">
      <Field id={`${prefix}-name`} label="Nom" error={errors.name} count={{ length: v.name.length, max: 60 }}>
        <input
          id={`${prefix}-name`}
          className={inputClass}
          value={v.name}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy(`${prefix}-name`, undefined, errors.name)}
          onChange={(e) => form.set("name", e.target.value)}
        />
      </Field>
      <Field id={`${prefix}-tagline`} label="Phrase d'accroche" error={errors.tagline} count={{ length: v.tagline.length, max: 300 }}>
        <textarea
          id={`${prefix}-tagline`}
          rows={2}
          className={textareaClass}
          value={v.tagline}
          aria-invalid={errors.tagline ? true : undefined}
          aria-describedby={describedBy(`${prefix}-tagline`, undefined, errors.tagline)}
          onChange={(e) => form.set("tagline", e.target.value)}
        />
      </Field>
      <fieldset>
        <legend className="text-sm font-medium text-ink">Couleur</legend>
        <div className="mt-2 flex flex-wrap gap-4">
          {ACCENTS.map((a) => (
            <label key={a.value} className="flex cursor-pointer items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name={`${prefix}-accent`}
                value={a.value}
                checked={v.accent === a.value}
                onChange={() => form.set("accent", a.value)}
                className="sr-only peer"
              />
              <span aria-hidden className={`h-7 w-7 rounded-full border-2 border-ivory ring-2 ring-line peer-checked:ring-terracotta-deep peer-focus-visible:outline peer-focus-visible:outline-2 ${a.swatch}`} />
              {a.label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field
        id={`${prefix}-imageId`}
        label="Photo de fond"
        help="En grand en haut de la page de détail de la famille, et en fond de son bloc sur la page Offres. Sans photo, ce bloc reste en couleur unie."
        error={errors.imageId}
      >
        <ImageField
          id={`${prefix}-imageId`}
          mode="photo"
          value={v.imageId}
          onChange={(id) => form.set("imageId", id)}
          library={library}
          onLibraryChange={setLibrary}
          shown={shownForFamily(family.slug)}
          emptyText="Aucune photo : un fond neutre s'affiche"
        />
      </Field>
      <Field
        id={`${prefix}-entryFormulaId`}
        label="Prix d'appel"
        help="La formule dont le prix s'affiche en « dès … » sur le site."
        error={errors.entryFormulaId}
      >
        <select
          id={`${prefix}-entryFormulaId`}
          className={inputClass}
          value={choices.some((c) => c.id === v.entryFormulaId) ? v.entryFormulaId : ""}
          aria-invalid={errors.entryFormulaId ? true : undefined}
          aria-describedby={describedBy(`${prefix}-entryFormulaId`, "aide", errors.entryFormulaId)}
          onChange={(e) => form.set("entryFormulaId", e.target.value)}
        >
          <option value="">Aucun</option>
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      <SaveBar dirty={form.dirty} pending={form.pending} onSave={() => void save()} onCancel={form.cancel} />
    </div>
  );
}
