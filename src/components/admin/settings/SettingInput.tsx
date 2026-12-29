"use client";

import type { MediaView } from "@/app/api/admin/media/view";
import ImageField, { type ShownImage } from "@/components/admin/fields/ImageField";
import RichTextEditor from "@/components/admin/fields/RichTextEditor";
import type { ImageMode } from "@/components/admin/fields/resize";
import Field, { describedBy } from "@/components/admin/ui/Field";
import Switch from "@/components/admin/ui/Switch";
import type { SettingDef } from "@/lib/settings/registry";
import FaqEditor from "./FaqEditor";
import { settingId } from "./useSettingsForm";

// Contrôle d'un réglage selon son type au registre (specs/05 §6).

export interface SettingInputProps {
  def: SettingDef;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  library: MediaView[];
  onLibraryChange: (library: MediaView[]) => void;
  imageMode?: ImageMode;
  /** Aide remplaçant celle du registre, ex. l'aide d'un contact vide. */
  help?: string;
  /** Libellé remplaçant celui du registre, ex. le libellé court sous un titre de partie. */
  label?: string;
  /** Pour un réglage d'image : ce que le site affiche quand il est vide. */
  shown?: ShownImage;
  /** Adresse de la partie du site réglée, pour un lien « Voir sur le site » à côté du libellé. */
  href?: string;
  /** Préfixe d'identifiant, quand le même réglage est affiché ailleurs sur l'écran. */
  idPrefix?: string;
}

/** Types dont le défaut est un texte, que « Texte par défaut » sait remettre. */
const RESETTABLE = new Set(["text", "longtext", "richtext", "list", "faq", "date"]);

export default function SettingInput(props: SettingInputProps) {
  const { def, value, onChange, error, library, onLibraryChange, imageMode = "photo" } = props;
  const id = props.idPrefix ? `${props.idPrefix}-${settingId(def.key)}` : settingId(def.key);
  const help = props.help ?? def.help;
  const label = props.label ?? def.label;
  const described = describedBy(id, help, error);
  const invalid = error ? true : undefined;

  if (def.type === "boolean") {
    return (
      <div className="flex items-start justify-between gap-4 py-2">
        <div>
          <p id={`${id}-label`} className="text-sm font-medium text-ink">{label}</p>
          {help && <p id={`${id}-help`} className="text-sm text-taupe">{help}</p>}
          {error && <p id={`${id}-error`} className="text-sm text-terracotta-deep">{error}</p>}
        </div>
        <Switch id={id} label={label} checked={value === "true"} describedBy={described} onChange={(c) => onChange(String(c))} />
      </div>
    );
  }

  const seeOnSite = props.href ? (
    <a href={props.href} target="_blank" rel="noreferrer" className="text-xs font-medium text-terracotta-deep underline">
      Voir sur le site<span className="sr-only"> : {label} (nouvel onglet)</span>
    </a>
  ) : undefined;
  const reset = RESETTABLE.has(def.type) ? (
    <button
      type="button"
      className="text-xs font-medium text-ink underline disabled:no-underline disabled:opacity-50"
      disabled={value === def.default}
      onClick={() => onChange(def.default)}
    >
      Texte par défaut
    </button>
  ) : undefined;
  const count =
    def.maxLength !== undefined && (def.type === "text" || def.type === "longtext")
      ? { length: value.length, max: def.maxLength }
      : undefined;

  let control;
  switch (def.type) {
    case "longtext":
      control = (
        <textarea id={id} rows={4} className="field h-auto py-3" value={value} aria-invalid={invalid}
          aria-describedby={described} onChange={(e) => onChange(e.target.value)} />
      );
      break;
    case "list":
      control = (
        <textarea id={id} rows={5} className="field h-auto py-3" value={value} aria-invalid={invalid}
          aria-describedby={described} placeholder="Un élément par ligne" onChange={(e) => onChange(e.target.value)} />
      );
      break;
    case "date":
      control = (
        <input id={id} type="date" className="field max-w-xs" value={value} aria-invalid={invalid}
          aria-describedby={described} onChange={(e) => onChange(e.target.value)} />
      );
      break;
    case "richtext":
      control = <RichTextEditor id={id} value={value} onChange={onChange} describedBy={described} />;
      break;
    case "faq":
      control = <FaqEditor id={id} value={value} onChange={onChange} describedBy={described} />;
      break;
    case "image":
      control = (
        <ImageField id={id} mode={imageMode} value={value} onChange={onChange} library={library}
          onLibraryChange={onLibraryChange} describedBy={described} shown={props.shown} />
      );
      break;
    default:
      control = (
        <input id={id} type="text" className="field" value={value} aria-invalid={invalid}
          aria-describedby={described} onChange={(e) => onChange(e.target.value)} />
      );
  }

  return (
    <Field id={id} label={label} help={help} error={error} count={count} action={reset ?? seeOnSite} helpFirst={def.type === "image"}>
      {control}
    </Field>
  );
}
