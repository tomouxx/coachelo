"use client";

import { Trash2 } from "lucide-react";
import { apiFetch } from "@/components/admin/api";
import ImageField from "@/components/admin/fields/ImageField";
import RichTextEditor from "@/components/admin/fields/RichTextEditor";
import Field, { describedBy } from "@/components/admin/ui/Field";
import SaveBar from "@/components/admin/ui/SaveBar";
import { SAVED } from "@/components/admin/ui/StatusRegion";
import Switch from "@/components/admin/ui/Switch";
import type { AdminOffer } from "@/lib/catalog/admin-views";
import { PLACES, type Place } from "@/lib/catalog/types";
import { useOffers } from "./context";
import { useDeleteDialog } from "./DeleteDialog";
import { failureStatus, fieldErrors, focusFirst, inputClass, textareaClass, useDraft } from "./form";

// Onglet « Offre » du panneau latéral (specs/05 §3.2).

const MAX_LINES = 12;
const MAX_LINE = 120;

function draftOf(o: AdminOffer | null) {
  return {
    name: o?.name ?? "",
    format: o?.format ?? "",
    includes: o?.includes.join("\n") ?? "",
    description: o?.description ?? "",
    audience: o?.audience ?? "",
    tag: o?.tag ?? "",
    places: (o?.places ?? []) as Place[],
    imageId: o?.imageId ?? "",
    featuredFormulaId: o?.featuredFormulaId ?? "",
    visible: o?.visible ?? true,
  };
}

function includeLines(text: string): string[] {
  return text.split("\n").map((l) => l.trim()).filter(Boolean);
}

export default function OfferForm({
  familyId,
  offer,
  onCreated,
  onDeleted,
}: {
  familyId: string;
  offer: AdminOffer | null;
  onCreated: (offer: AdminOffer) => void;
  onDeleted: () => void;
}) {
  const { notify, replaceOffer, removeOffer, library, setLibrary, placeLabels } = useOffers();
  const form = useDraft(draftOf(offer));
  const { ask, dialog } = useDeleteDialog();
  const { values: v, errors } = form;
  const prefix = "offer";
  const id = (field: string) => `${prefix}-${field}`;
  const lines = includeLines(v.includes);

  function check(): Record<string, string> {
    const local: Record<string, string> = {};
    if (v.name.trim() === "") local.name = "Indique un nom.";
    if (lines.length > MAX_LINES) local.includes = `${MAX_LINES} lignes au plus.`;
    else if (lines.some((l) => l.length > MAX_LINE)) local.includes = `${MAX_LINE} caractères au plus par ligne.`;
    return local;
  }

  async function save() {
    const local = check();
    if (Object.keys(local).length > 0) {
      form.setErrors(local);
      notify({ tone: "error", text: Object.values(local)[0] });
      focusFirst(prefix, local);
      return;
    }
    const body = { ...v, includes: lines, imageId: v.imageId || null, featuredFormulaId: v.featuredFormulaId || null };
    form.setPending(true);
    try {
      const saved = offer
        ? await apiFetch<AdminOffer>("PATCH", `/api/admin/offers/${offer.id}`, body)
        : await apiFetch<AdminOffer>("POST", "/api/admin/offers", { ...body, familyId });
      replaceOffer(saved);
      form.commit(draftOf(saved));
      notify(SAVED);
      if (!offer) onCreated(saved);
    } catch (err) {
      const fields = fieldErrors(err);
      form.setErrors(fields);
      notify(failureStatus(err));
      focusFirst(prefix, fields);
    }
    form.setPending(false);
  }

  function togglePlace(place: Place, on: boolean) {
    form.set("places", PLACES.filter((p) => (p === place ? on : v.places.includes(p))));
  }

  const text = (field: "name" | "audience" | "tag", label: string, max: number) => (
    <Field id={id(field)} label={label} error={errors[field]} count={{ length: v[field].length, max }}>
      <input
        id={id(field)}
        className={inputClass}
        value={v[field]}
        aria-invalid={errors[field] ? true : undefined}
        aria-describedby={describedBy(id(field), undefined, errors[field])}
        onChange={(e) => form.set(field, e.target.value)}
      />
    </Field>
  );

  return (
    <div className="space-y-5">
      {text("name", "Nom", 80)}
      <Field id={id("format")} label="Phrase de format" error={errors.format} count={{ length: v.format.length, max: 300 }}>
        <textarea
          id={id("format")}
          rows={2}
          className={textareaClass}
          value={v.format}
          aria-invalid={errors.format ? true : undefined}
          onChange={(e) => form.set("format", e.target.value)}
        />
      </Field>
      <Field
        id={id("includes")}
        label="Ce qui est inclus"
        help="Un élément par ligne, 12 lignes au plus."
        error={errors.includes}
        count={{ length: lines.length, max: MAX_LINES }}
      >
        <textarea
          id={id("includes")}
          rows={5}
          className={textareaClass}
          value={v.includes}
          aria-invalid={errors.includes ? true : undefined}
          aria-describedby={describedBy(id("includes"), "aide", errors.includes)}
          onChange={(e) => form.set("includes", e.target.value)}
        />
      </Field>
      <Field id={id("description")} label="Description" error={errors.description}>
        <RichTextEditor id={id("description")} value={v.description} onChange={(value) => form.set("description", value)} />
      </Field>
      {text("audience", "Pour qui", 190)}
      {text("tag", "Étiquette", 30)}
      <fieldset>
        <legend className="text-sm font-medium text-ink">Lieux</legend>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
          {PLACES.map((place) => (
            <label key={place} className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                className="h-4 w-4 accent-terracotta-deep"
                checked={v.places.includes(place)}
                onChange={(e) => togglePlace(place, e.target.checked)}
              />
              {placeLabels[place]}
            </label>
          ))}
        </div>
      </fieldset>
      <Field id={id("imageId")} label="Photo" error={errors.imageId}>
        <ImageField id={id("imageId")} mode="photo" value={v.imageId} onChange={(m) => form.set("imageId", m)} library={library} onLibraryChange={setLibrary} />
      </Field>
      {offer && (
        <Field id={id("featuredFormulaId")} label="Formule mise en avant" error={errors.featuredFormulaId}>
          <select
            id={id("featuredFormulaId")}
            className={inputClass}
            value={offer.formulas.some((f) => f.id === v.featuredFormulaId) ? v.featuredFormulaId : ""}
            onChange={(e) => form.set("featuredFormulaId", e.target.value)}
          >
            <option value="">La première formule</option>
            {offer.formulas.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
                {f.visible ? "" : " (masquée)"}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium text-ink">Visible sur le site</span>
        <Switch id={id("visible")} checked={v.visible} onChange={(on) => form.set("visible", on)} label="Offre visible sur le site" />
      </div>

      {offer && (
        <div className="border-t border-line pt-5">
          <button
            type="button"
            className="inline-flex items-center gap-2 text-sm font-medium text-terracotta-deep hover:underline"
            onClick={() =>
              ask({
                title: `Supprimer l'offre « ${offer.name} » ?`,
                path: `/api/admin/offers/${offer.id}`,
                onDeleted: () => {
                  removeOffer(offer.id);
                  onDeleted();
                },
                hide: async () => {
                  const saved = await apiFetch<AdminOffer>("PATCH", `/api/admin/offers/${offer.id}`, { visible: false });
                  replaceOffer(saved);
                  form.commit({ ...form.values, visible: false });
                },
              })
            }
          >
            <Trash2 aria-hidden className="h-4 w-4" />
            Supprimer l&apos;offre
          </button>
        </div>
      )}

      {offer ? (
        <SaveBar dirty={form.dirty} pending={form.pending} onSave={() => void save()} onCancel={form.cancel} />
      ) : (
        <button type="button" className="btn-primary" disabled={form.pending} onClick={() => void save()}>
          Créer l&apos;offre
        </button>
      )}
      {dialog}
    </div>
  );
}
