"use client";

import { useState } from "react";
import { ApiClientError, apiFetch, errorMessage } from "@/components/admin/api";
import { useUnsavedGuard } from "@/components/admin/ui/SaveBar";
import StatusRegion, { SAVED, type Status } from "@/components/admin/ui/StatusRegion";
import type { PlaceLabels } from "@/components/offers/actions";
import type { AdminFamily, AdminFormula } from "@/lib/catalog/admin-views";
import type { PricesResult } from "@/lib/catalog/admin-prices";
import { addDays, formatDay, isDay } from "@/lib/time/zurich";
import HistoryPanel from "./HistoryPanel";
import OfferPreview from "./OfferPreview";
import PriceTable from "./PriceTable";
import { cellId, draftOf, draftsOf, rowChanged, toPriceRow, type Drafts, type RowDraft } from "./rows";

// Écran Tarifs (specs/05 §4) : tous les prix dans un seul tableau, un seul
// enregistrement, aperçu des deux périodes, historique par formule.

function replaceFormulas(families: AdminFamily[], updated: AdminFormula[]): AdminFamily[] {
  const byId = new Map(updated.map((f) => [f.id, f]));
  return families.map((fam) => ({
    ...fam,
    offers: fam.offers.map((o) => ({ ...o, formulas: o.formulas.map((f) => byId.get(f.id) ?? f) })),
  }));
}

function focusError(errors: Record<string, string>): void {
  const first = Object.keys(errors)[0];
  const match = first?.match(/^rows\.([^.]+)\.(.+)$/);
  if (match) document.getElementById(cellId(match[1], match[2]))?.focus();
}

export default function PricesScreen({
  families: initialFamilies,
  launchUntil: initialLaunchUntil,
  names,
  places,
}: {
  families: AdminFamily[];
  launchUntil: string;
  names: Record<string, string>;
  places: PlaceLabels;
}) {
  const formulasOf = (list: AdminFamily[]) => list.flatMap((f) => f.offers.flatMap((o) => o.formulas));
  const [families, setFamilies] = useState(initialFamilies);
  const [savedLaunch, setSavedLaunch] = useState(initialLaunchUntil);
  const [launchUntil, setLaunchUntil] = useState(initialLaunchUntil);
  const [drafts, setDrafts] = useState<Drafts>(() => draftsOf(formulasOf(initialFamilies)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState(false);
  const [historyId, setHistoryId] = useState<string | null>(null);

  const formulas = formulasOf(families);
  const changed = new Set(formulas.filter((f) => rowChanged(drafts[f.id], draftOf(f))).map((f) => f.id));
  const dateChanged = launchUntil !== savedLaunch;
  const dirty = changed.size > 0 || dateChanged;
  useUnsavedGuard(dirty);

  function edit(id: string, field: keyof RowDraft, value: string | boolean) {
    setDrafts((d) => ({ ...d, [id]: { ...d[id], [field]: value } }));
    const apiField = field === "launchPrice" ? "launchPriceCents" : field === "fullPrice" ? "fullPriceCents" : field;
    setErrors(({ [`rows.${id}.${apiField}`]: _removed, ...rest }) => rest);
  }

  function cancel() {
    setDrafts(draftsOf(formulas));
    setLaunchUntil(savedLaunch);
    setErrors({});
    setStatus(null);
  }

  async function save() {
    let local: Record<string, string> = {};
    const rows = formulas
      .filter((f) => changed.has(f.id))
      .map((f) => {
        const { row, errors: rowErrors } = toPriceRow(f.id, f.updatedAt, drafts[f.id]);
        local = { ...local, ...rowErrors };
        return row;
      });
    if (dateChanged && !isDay(launchUntil)) local.launchUntil = "Indique une date valide.";
    if (Object.keys(local).length > 0) {
      setErrors(local);
      setStatus({ tone: "error", text: "Certains prix sont invalides." });
      if (local.launchUntil) document.getElementById("launch-until")?.focus();
      else focusError(local);
      return;
    }
    setPending(true);
    setStatus(null);
    try {
      const res = await apiFetch<PricesResult>("PUT", "/api/admin/prices", {
        ...(dateChanged ? { launchUntil } : {}),
        rows,
      });
      setFamilies((list) => replaceFormulas(list, res.rows));
      setDrafts((d) => ({ ...d, ...draftsOf(res.rows) }));
      setSavedLaunch(res.launchUntil);
      setLaunchUntil(res.launchUntil);
      setErrors({});
      setStatus(SAVED);
    } catch (err) {
      const fields = err instanceof ApiClientError ? (err.fields ?? {}) : {};
      setErrors(fields);
      setStatus({ tone: "error", text: errorMessage(err) });
      focusError(fields);
    }
    setPending(false);
  }

  function restored(updated: AdminFormula) {
    setFamilies((list) => replaceFormulas(list, [updated]));
    setDrafts((d) => ({ ...d, [updated.id]: draftOf(updated) }));
    setStatus({ tone: "success", text: "Prix rétabli" });
  }

  const labelOf = new Map(formulas.map((f) => [f.id, f.label]));
  const errorList = Object.entries(errors).map(([key, message]) => {
    const id = key.match(/^rows\.([^.]+)\./)?.[1];
    return { key, text: id ? `${labelOf.get(id) ?? ""} : ${message}` : message };
  });
  const historyFormula = formulas.find((f) => f.id === historyId) ?? null;

  return (
    <div className="space-y-8">
      <header className="max-w-3xl">
        <h1 className="type-h2 text-ink">Tarifs</h1>
        <p className="mt-2 text-taupe">Tous tes prix dans un seul tableau. Modifie ce qu&apos;il faut, puis enregistre une seule fois.</p>
      </header>

      <section className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-card border border-line bg-ivory p-6 shadow-card">
        <div className="space-y-2">
          <label htmlFor="launch-until" className="text-sm font-medium text-ink">Fin des tarifs de lancement</label>
          <input
            id="launch-until"
            type="date"
            className="field w-auto"
            value={launchUntil}
            aria-invalid={errors.launchUntil ? true : undefined}
            onChange={(e) => {
              setLaunchUntil(e.target.value);
              setErrors(({ launchUntil: _removed, ...rest }) => rest);
            }}
          />
        </div>
        <p className="pb-3 text-sm text-taupe">
          {isDay(launchUntil) ? `Tarif plein à partir du ${formatDay(addDays(launchUntil, 1), "short")}` : "Sans date, le tarif plein s'applique."}
        </p>
      </section>

      <div className="grid gap-8 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-4">
          <PriceTable families={families} drafts={drafts} changed={changed} errors={errors} onChange={edit} onHistory={setHistoryId} />
          {errorList.length > 0 && (
            <ul className="space-y-1 text-sm text-terracotta-deep">
              {errorList.map((e) => (
                <li key={e.key}>{e.text}</li>
              ))}
            </ul>
          )}
          <StatusRegion status={status} />
        </div>
        <OfferPreview families={families} drafts={drafts} launchUntil={launchUntil} places={places} />
      </div>

      {dirty && (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-ivory px-5 py-3 shadow-card">
          <p className="text-sm font-medium text-ink">
            Modifications non enregistrées
            {changed.size > 0 && ` · ${changed.size} ${changed.size > 1 ? "lignes modifiées" : "ligne modifiée"}`}
            {dateChanged && " · date de fin modifiée"}
          </p>
          <div className="flex gap-3">
            <button type="button" className="btn-secondary-light" onClick={cancel} disabled={pending}>
              Annuler
            </button>
            <button type="button" className="btn-primary" onClick={() => void save()} disabled={pending}>
              {pending ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </div>
      )}

      {historyFormula && (
        <HistoryPanel
          key={historyFormula.id}
          formula={historyFormula}
          names={names}
          locked={dirty}
          onRestored={restored}
          onClose={() => setHistoryId(null)}
        />
      )}
    </div>
  );
}
