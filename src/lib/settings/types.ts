// Types du registre des réglages (specs/02 §4.1).

export type SettingType =
  | "text" | "longtext" | "richtext" | "image" | "boolean" | "date" | "list" | "faq";

export type SettingGroup =
  | "Identité" | "Tarifs" | "Rubriques" | "Référencement"
  | "Accueil" | "Offres" | "À propos" | "Contact" | "Réservation" | "Pages légales";

export interface SettingDef {
  key: string;
  group: SettingGroup;
  label: string;
  type: SettingType;
  default: string;
  help?: string;
  maxLength?: number;
}

export type Settings = Record<string, string>;

/** Raccourci de déclaration : `def(groupe, clé, type, libellé, défaut, options)`. */
export function def(
  group: SettingGroup,
  key: string,
  type: SettingType,
  label: string,
  defaultValue: string,
  options: { help?: string; maxLength?: number } = {},
): SettingDef {
  return { key, group, label, type, default: defaultValue, ...options };
}
