"use client";

import { ImageUp, Images, Trash2 } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import type { MediaView } from "@/app/api/admin/media/view";
import { apiFetch, errorMessage } from "@/components/admin/api";
import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import MediaThumb from "@/components/admin/ui/MediaThumb";
import StatusRegion, { SAVED, type Status } from "@/components/admin/ui/StatusRegion";
import { ACCEPTED_TYPES, RESIZE_MODES, ResizeError, resizeImage, type ImageMode } from "./resize";

// Choix d'une image (MediaPicker de specs/05 §8) : téléversement après
// réduction dans le navigateur, choix dans la photothèque, description.

const MAX_ALT = 190;

/** L'image est dans la photothèque, mais le site ne la montre qu'une fois l'écran enregistré. */
const UPLOADED: Status = { tone: "success", text: "Photo envoyée. Enregistre pour l'afficher sur le site." };

/** Image que le site affiche tant qu'aucune n'est choisie : photo de départ ou photo reprise d'ailleurs. */
export interface ShownImage {
  src: string;
  alt: string;
  /** D'où vient l'image, en minuscules et sans article : « photo de départ ». */
  note: string;
}

export interface ImageFieldProps {
  id: string;
  mode: ImageMode;
  /** Identifiant du média choisi, ou "". */
  value: string;
  onChange: (id: string) => void;
  /** Photothèque partagée par les champs de l'écran, du plus récent au plus ancien. */
  library: MediaView[];
  onLibraryChange: (library: MediaView[]) => void;
  describedBy?: string;
  /** Ce que le site affiche quand le champ est vide. */
  shown?: ShownImage;
  /** Texte de l'emplacement vide quand le site n'affiche rien, ex. « Aucune photo : un fond neutre s'affiche ». */
  emptyText?: string;
}

/** Vignette légendée : la photo que le visiteur voit aujourd'hui à cet emplacement. */
function Shown({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure className="overflow-hidden rounded-field border border-line bg-nude">
      <MediaThumb src={src} alt={alt} className="h-48 w-full object-contain" />
      <figcaption className="border-t border-line bg-ivory px-3 py-2 text-sm text-ink">{caption}</figcaption>
    </figure>
  );
}

function Preview({
  media,
  mode,
  shown,
  emptyText,
}: {
  media: MediaView | undefined;
  mode: ImageMode;
  shown?: ShownImage;
  emptyText?: string;
}) {
  if (!media) {
    if (shown) return <Shown src={shown.src} alt={shown.alt} caption={`Sur le site aujourd'hui · ${shown.note}`} />;
    return (
      <div className="flex h-32 items-center justify-center rounded-field border border-dashed border-line bg-ivory px-4 text-center text-sm text-taupe">
        {emptyText ?? (mode === "logo" ? "Aucun logo" : "Aucune photo")}
      </div>
    );
  }
  if (mode === "logo") {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { label: "Sur fond clair", tile: "bg-nude text-ink" },
          { label: "Sur fond sombre", tile: "bg-ink text-ivory" },
        ].map(({ label, tile }) => (
          <figure key={label} className={`flex h-32 flex-col items-center justify-center gap-3 rounded-field ${tile}`}>
            <MediaThumb src={media.url} alt={media.alt} className="h-10 w-auto max-w-[80%] object-contain" />
            <figcaption className="type-label">{label}</figcaption>
          </figure>
        ))}
      </div>
    );
  }
  return <Shown src={media.url} alt={media.alt} caption="Sur le site aujourd'hui · ta photo" />;
}

function AltEditor({ media, onSaved }: { media: MediaView; onSaved: (m: MediaView, status: Status) => void }) {
  const [alt, setAlt] = useState(media.alt);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inputId = `alt-${media.id}`;

  async function save() {
    setPending(true);
    setError("");
    try {
      const updated = await apiFetch<MediaView>("PATCH", `/api/admin/media/${media.id}`, { alt });
      onSaved(updated, SAVED);
    } catch (err) {
      setError(errorMessage(err));
    }
    setPending(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          Description de l&apos;image
        </label>
        <span className={`text-xs ${alt.length > MAX_ALT ? "text-terracotta-deep" : "text-taupe"}`}>
          {alt.length}/{MAX_ALT}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          id={inputId}
          className="field min-w-0 flex-1"
          value={alt}
          maxLength={MAX_ALT}
          onChange={(e) => setAlt(e.target.value)}
          aria-describedby={`${inputId}-help${error ? ` ${inputId}-error` : ""}`}
        />
        <button type="button" className="btn-secondary-light" onClick={save} disabled={pending || alt === media.alt}>
          Enregistrer la description
        </button>
      </div>
      <p id={`${inputId}-help`} className="text-sm text-taupe">
        Ce que montre l&apos;image, pour les personnes qui ne la voient pas.
      </p>
      {error && (
        <p id={`${inputId}-error`} className="text-sm text-terracotta-deep">
          {error}
        </p>
      )}
    </div>
  );
}

export default function ImageField({
  id,
  mode,
  value,
  onChange,
  library,
  onLibraryChange,
  describedBy,
  shown,
  emptyText,
}: ImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [browsing, setBrowsing] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [toDelete, setToDelete] = useState<MediaView | null>(null);
  const current = library.find((m) => m.id === value);
  const noun = mode === "logo" ? "le logo" : "la photo";

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPending(true);
    setStatus(null);
    try {
      const { blob } = await resizeImage(file, RESIZE_MODES[mode]);
      const form = new FormData();
      const ext = blob.type.split("/")[1] ?? "img";
      form.append("file", blob, `image.${ext}`);
      const saved = await apiFetch<Omit<MediaView, "createdAt">>("POST", "/api/admin/media", form);
      onLibraryChange([{ ...saved, createdAt: new Date().toISOString() }, ...library]);
      onChange(saved.id);
      setStatus(UPLOADED);
    } catch (err) {
      setStatus({ tone: "error", text: err instanceof ResizeError ? err.message : errorMessage(err) });
    }
    setPending(false);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setPending(true);
    try {
      await apiFetch("DELETE", `/api/admin/media/${toDelete.id}`);
      onLibraryChange(library.filter((m) => m.id !== toDelete.id));
      if (value === toDelete.id) onChange("");
      setStatus(SAVED);
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
    setToDelete(null);
    setPending(false);
  }

  return (
    <div id={id} className="space-y-4" aria-describedby={describedBy}>
      <Preview media={current} mode={mode} shown={shown} emptyText={emptyText} />

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          id={`${id}-file`}
          type="file"
          accept={ACCEPTED_TYPES}
          className="sr-only"
          onChange={onFile}
          disabled={pending}
        />
        <button type="button" className="btn-secondary-light" onClick={() => inputRef.current?.click()} disabled={pending}>
          <ImageUp className="h-4 w-4" aria-hidden />
          {pending ? "Envoi…" : !current && !shown ? "Téléverser" : mode === "logo" ? "Remplacer le logo" : "Remplacer la photo"}
        </button>
        <button
          type="button"
          className="btn-secondary-light"
          aria-expanded={browsing}
          aria-controls={`${id}-library`}
          onClick={() => setBrowsing((v) => !v)}
        >
          <Images className="h-4 w-4" aria-hidden />
          Choisir dans mes photos
        </button>
        {value && (
          <button type="button" className="text-sm font-medium text-terracotta-deep underline" onClick={() => onChange("")}>
            {shown ? `Revenir à la ${shown.note}` : `Retirer ${noun}`}
          </button>
        )}
      </div>
      <p className="text-sm text-taupe">
        {mode === "logo"
          ? "PNG ou WebP à fond transparent de préférence. L'image est réduite à 600 pixels de large."
          : "JPG, PNG ou WebP. L'image est réduite avant l'envoi."}
      </p>

      {browsing && (
        <div id={`${id}-library`} className="rounded-field border border-line bg-ivory p-3">
          {library.length === 0 ? (
            <p className="text-sm text-taupe">Aucune image téléversée pour l&apos;instant.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {library.map((m) => (
                <li key={m.id} className="relative">
                  <button
                    type="button"
                    aria-pressed={m.id === value}
                    aria-label={`Choisir ${m.alt || "cette image"}`}
                    onClick={() => onChange(m.id)}
                    className={`block aspect-square w-full overflow-hidden rounded-field border-2 bg-nude ${
                      m.id === value ? "border-terracotta" : "border-transparent"
                    }`}
                  >
                    <MediaThumb src={m.url} alt="" className="h-full w-full object-cover" lazy />
                  </button>
                  <button
                    type="button"
                    className="absolute right-1 top-1 inline-flex h-8 w-8 items-center justify-center rounded-full bg-ivory/90 text-ink"
                    aria-label={`Supprimer ${m.alt || "cette image"}`}
                    onClick={() => setToDelete(m)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {current && (
        <AltEditor
          key={current.id}
          media={current}
          onSaved={(updated, s) => {
            onLibraryChange(library.map((m) => (m.id === updated.id ? { ...m, alt: updated.alt } : m)));
            setStatus(s);
          }}
        />
      )}

      <StatusRegion status={status} />
      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer cette image ?"
        message="L'image disparaît de ta photothèque. Une image encore utilisée sur le site ne peut pas être supprimée."
        pending={pending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
