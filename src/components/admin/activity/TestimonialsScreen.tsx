"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TestimonialView } from "@/app/api/admin/testimonials/view";
import { apiFetch, errorMessage } from "@/components/admin/api";
import ScreenHeader from "@/components/admin/settings/ScreenHeader";
import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import MoveButtons from "@/components/admin/ui/MoveButtons";
import StatusRegion, { SAVED, type Status } from "@/components/admin/ui/StatusRegion";
import Switch from "@/components/admin/ui/Switch";
import TestimonialForm, { type TestimonialValues } from "./TestimonialForm";

// Écran Témoignages : création (non publiée), modification, publication, ordre et
// suppression (specs/05 §5.4). Ni note en étoiles ni témoignage d'exemple.

const EMPTY: TestimonialValues = { name: "", program: "", quote: "" };

function sortList(list: TestimonialView[]): TestimonialView[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
}

export default function TestimonialsScreen({ initial }: { initial: TestimonialView[] }) {
  const [items, setItems] = useState(() => sortList(initial));
  const [editing, setEditing] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [status, setStatus] = useState<Status>(null);
  const [toDelete, setToDelete] = useState<TestimonialView | null>(null);
  const [pending, setPending] = useState(false);

  function replace(saved: TestimonialView) {
    setItems((list) => sortList(list.map((t) => (t.id === saved.id ? saved : t))));
    setStatus(SAVED);
  }

  async function create(values: TestimonialValues) {
    const created = await apiFetch<TestimonialView>("POST", "/api/admin/testimonials", values);
    setItems((list) => sortList([...list, created]));
    setFormKey((k) => k + 1);
    setStatus({ tone: "success", text: "Enregistré. Le témoignage reste masqué tant que tu ne le publies pas." });
  }

  async function update(id: string, values: TestimonialValues) {
    replace(await apiFetch<TestimonialView>("PATCH", `/api/admin/testimonials/${id}`, values));
    setEditing(null);
  }

  async function publish(t: TestimonialView, published: boolean) {
    setStatus(null);
    try {
      replace(await apiFetch<TestimonialView>("PATCH", `/api/admin/testimonials/${t.id}`, { published }));
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
  }

  async function move(t: TestimonialView, direction: "up" | "down") {
    setStatus(null);
    try {
      const order = await apiFetch<{ id: string; sortOrder: number }[]>("POST", "/api/admin/catalog/reorder", {
        kind: "testimonial",
        id: t.id,
        direction,
      });
      const rank = new Map(order.map((o) => [o.id, o.sortOrder]));
      setItems((list) => sortList(list.map((x) => ({ ...x, sortOrder: rank.get(x.id) ?? x.sortOrder }))));
      setStatus(SAVED);
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setPending(true);
    try {
      await apiFetch("DELETE", `/api/admin/testimonials/${toDelete.id}`);
      setItems((list) => list.filter((t) => t.id !== toDelete.id));
      setStatus(SAVED);
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
    setToDelete(null);
    setPending(false);
  }

  return (
    <div className="max-w-4xl">
      <ScreenHeader title="Témoignages" intro="Les mots de tes clientes. Seuls les témoignages publiés apparaissent sur le site, dans cet ordre." />

      <section aria-labelledby="new-testimonial" className="rounded-card bg-ivory p-6 shadow-card">
        <h2 id="new-testimonial" className="type-h4 mb-4 text-ink">
          Ajouter un témoignage
        </h2>
        <TestimonialForm key={formKey} idPrefix="testimonial-new" initial={EMPTY} submitLabel="Ajouter" onSubmit={create} onStatus={setStatus} />
      </section>

      <StatusRegion status={status} className="my-4" />

      {items.length === 0 && <p className="text-center text-taupe">Aucun témoignage pour le moment.</p>}
      <ol className="space-y-4">
        {items.map((t, index) => (
          <li key={t.id} className="rounded-card bg-ivory p-6 shadow-card">
            {editing === t.id ? (
              <TestimonialForm
                idPrefix={`testimonial-${t.id}`}
                initial={{ name: t.name, program: t.program, quote: t.quote }}
                submitLabel="Enregistrer"
                onSubmit={(values) => update(t.id, values)}
                onCancel={() => setEditing(null)}
                onStatus={setStatus}
              />
            ) : (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <blockquote className="min-w-0">
                  <p className="whitespace-pre-line break-words text-ink">« {t.quote} »</p>
                  <footer className="mt-2 text-sm text-taupe">
                    {t.name}
                    {t.program && `, ${t.program}`}
                  </footer>
                </blockquote>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className="flex items-center gap-2 text-sm text-ink">
                    <Switch id={`testimonial-published-${t.id}`} checked={t.published} onChange={(v) => publish(t, v)} label={`Publier le témoignage de ${t.name}`} />
                    {t.published ? "Publié" : "Masqué"}
                  </span>
                  <MoveButtons label={`le témoignage de ${t.name}`} canUp={index > 0} canDown={index < items.length - 1} onMove={(d) => move(t, d)} />
                  <button
                    type="button"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-field hover:bg-nude"
                    onClick={() => setEditing(t.id)}
                    aria-label={`Modifier le témoignage de ${t.name}`}
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-field text-terracotta-deep hover:bg-nude"
                    onClick={() => setToDelete(t)}
                    aria-label={`Supprimer le témoignage de ${t.name}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce témoignage ?"
        message="Le témoignage est effacé définitivement. Pour le retirer du site sans le perdre, masque-le plutôt."
        pending={pending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
