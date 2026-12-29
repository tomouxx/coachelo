import type { MediaView } from "@/app/api/admin/media/view";
import type { ShownImage } from "@/components/admin/fields/ImageField";
import { familyPhoto, INHERITED_IMAGE, PHOTOS, settingPhoto } from "@/components/site/photos";
import type { SettingDef, Settings } from "@/lib/settings/registry";

// Rangement des réglages d'un onglet en parties du site (specs/05 §6) : le
// libellé « Lieux, photo en salle » donne la partie « Lieux » et le champ
// « Photo en salle ». Chaque partie sait où elle s'affiche sur le site.

export interface Section {
  /** Titre de la partie, ou "" pour des champs sans partie. */
  title: string;
  /** Adresse de la partie sur le site, pour le lien « Voir sur le site ». */
  href?: string;
  fields: { def: SettingDef; label: string }[];
}

const SEPARATOR = ", ";

/** Préfixes de clé et adresse de la partie du site qu'ils règlent, du plus précis au plus large. */
const PLACES: [prefix: string, href: string][] = [
  ["home.hero.", "/#accueil"],
  ["home.manifesto", "/#manifeste"],
  ["home.places.", "/#lieux"],
  ["home.offers.", "/#offres"],
  ["home.nutrition.", "/#methode"],
  ["home.about.", "/#a-propos"],
  ["home.testimonials.", "/#temoignages"],
  ["home.steps.", "/#parcours"],
  ["home.faq.", "/#faq"],
  ["home.cta.", "/#reserver"],
  ["offers.", "/offres"],
  ["about.", "/a-propos"],
  ["contactPage.", "/contact"],
  ["booking.", "/reservation"],
  ["legal.mentions", "/mentions-legales"],
  ["legal.privacy", "/confidentialite"],
  ["legal.cgv", "/cgv"],
];

export function sectionHref(key: string): string | undefined {
  return PLACES.find(([prefix]) => key.startsWith(prefix))?.[1];
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Partie et libellé court d'un réglage. Sans virgule, le réglage n'a pas de partie. */
export function splitLabel(label: string): { section: string; field: string } {
  const at = label.indexOf(SEPARATOR);
  if (at === -1) return { section: "", field: label };
  return { section: label.slice(0, at), field: capitalize(label.slice(at + SEPARATOR.length)) };
}

/** Réglages regroupés par partie, dans l'ordre du registre. */
export function toSections(defs: readonly SettingDef[]): Section[] {
  const sections: Section[] = [];
  for (const def of defs) {
    const { section, field } = splitLabel(def.label);
    let current = sections.find((s) => s.title === section && section !== "");
    if (!current) {
      current = { title: section, href: sectionHref(def.key), fields: [] };
      sections.push(current);
    }
    current.fields.push({ def, label: field });
  }
  return sections;
}

const STARTING = "photo de départ";

function starting(slot: keyof typeof PHOTOS | undefined): ShownImage | undefined {
  if (!slot) return undefined;
  return { src: PHOTOS[slot].src, alt: PHOTOS[slot].alt, note: STARTING };
}

/** Ce que le site affiche pour un réglage d'image laissé vide. */
export function shownForSetting(key: string, values: Settings, library: readonly MediaView[]): ShownImage | undefined {
  const inherited = Object.hasOwn(INHERITED_IMAGE, key) ? INHERITED_IMAGE[key] : undefined;
  const media = inherited ? library.find((m) => m.id === values[inherited.from]) : undefined;
  if (inherited && media) return { src: media.url, alt: media.alt, note: inherited.note };
  return starting(settingPhoto(key));
}

/** Ce que le site affiche pour une famille sans photo téléversée. */
export function shownForFamily(slug: string): ShownImage | undefined {
  return starting(familyPhoto(slug));
}
