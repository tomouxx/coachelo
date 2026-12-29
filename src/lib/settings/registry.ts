import { HOME_SETTINGS } from "./registry-home";
import { LEGAL_SETTINGS } from "./registry-legal";
import { PAGE_SETTINGS } from "./registry-pages";
import { def, type SettingDef } from "./types";

export type { SettingDef, SettingGroup, SettingType, Settings } from "./types";

// Registre des réglages (specs/02 §4). Les textes propres aux pages sont
// dans les fichiers registry-*.ts (specs/06 §8).

const CONTACT_HELP = "Laissé vide, ce moyen de contact n'apparaît pas sur le site.";

const TRANSVERSE: SettingDef[] = [
  def("Identité", "brand.name", "text", "Nom", "Élodie Duhayon"),
  def("Identité", "brand.title", "text", "Intitulé", "Coach sportive & Nutrition", { maxLength: 60 }),
  def("Identité", "brand.credential", "text", "Ligne de certification",
    "Infirmière diplômée · Fitness Trainer certifiée FITSPRO", { maxLength: 120 }),
  def("Identité", "brand.logo", "image", "Logo", "", {
    help: "Sans logo téléversé, le monogramme et ton nom s'affichent.",
  }),
  def("Identité", "places.gym", "text", "Lieu en salle", "En salle à Cugy"),
  def("Identité", "places.gymDetail", "text", "Lieu en salle, précision", "Anatis Fitness Club, Cugy"),
  def("Identité", "places.outdoor", "text", "Lieu en extérieur", "En extérieur"),
  def("Identité", "places.outdoorDetail", "text", "Lieu en extérieur, précision", "Poliez-Pittet"),
  def("Identité", "places.online", "text", "Lieu en ligne", "En ligne"),
  def("Identité", "contact.email", "text", "E-mail", "contact@coachelo.ch", { help: CONTACT_HELP }),
  def("Identité", "contact.phone", "text", "Téléphone", "", { help: CONTACT_HELP }),
  def("Identité", "contact.address", "text", "Adresse", "Cugy, Suisse", { help: CONTACT_HELP }),
  def("Identité", "contact.instagram", "text", "Instagram", "", { help: CONTACT_HELP }),
  def("Identité", "contact.hours", "text", "Horaires", "Lun-Ven 8h-19h · Sam 9h-13h", { help: CONTACT_HELP }),
  def("Tarifs", "pricing.launchUntil", "date", "Fin du tarif de lancement", "2027-04-30"),
  def("Rubriques", "feature.blog", "boolean", "Blog", "false", {
    help: "Le blog n'a pas été revu pour cette version du site",
  }),
  def("Rubriques", "feature.newsletter", "boolean", "Newsletter", "false"),
  def("Rubriques", "feature.testimonials", "boolean", "Témoignages", "true"),
  def("Référencement", "seo.title", "text", "Titre pour les moteurs de recherche",
    "Élodie Duhayon · Coach sportive & Nutrition à Cugy", { maxLength: 70 }),
  def("Référencement", "seo.description", "longtext", "Description pour les moteurs de recherche",
    "Coaching sportif et nutrition en salle à Cugy, en extérieur et en ligne. Élodie Duhayon, infirmière diplômée et Fitness Trainer certifiée.",
    { maxLength: 160 }),
  def("Référencement", "seo.googleVerification", "text", "Code de validation Google Search Console", "", {
    help: "Colle ici la balise ou le code donné par Google Search Console (méthode « Balise HTML »). Vide, rien n'est ajouté au site.",
    maxLength: 200,
  }),
  def("Référencement", "seo.bingVerification", "text", "Code de validation Bing Webmaster Tools", "", {
    help: "Colle ici la balise ou le code donné par Bing Webmaster Tools (méthode « Balise meta »). Vide, rien n'est ajouté au site.",
    maxLength: 200,
  }),
];

export const REGISTRY: readonly SettingDef[] = Object.freeze([
  ...TRANSVERSE,
  ...HOME_SETTINGS,
  ...PAGE_SETTINGS,
  ...LEGAL_SETTINGS,
]);

const BY_KEY = new Map(REGISTRY.map((d) => [d.key, d]));

export function findSetting(key: string): SettingDef | undefined {
  return BY_KEY.get(key);
}
