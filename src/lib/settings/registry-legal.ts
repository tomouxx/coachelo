import type { RichDoc } from "@/lib/richtext/schema";
import { def, type SettingDef } from "./types";

// Groupe « Pages légales » (specs/06 §8.6). Chaque défaut est un document de
// texte riche : un titre par élément du plan, suivi d'un paragraphe.
// Ces textes sont un point de départ, à faire relire avant la mise en ligne.

type Section = [title: string, text: string];

function legalDoc(sections: Section[]): string {
  const doc: RichDoc = {
    type: "doc",
    content: sections.flatMap(([title, text]) => [
      { type: "heading" as const, attrs: { level: 3 as const }, content: [{ type: "text" as const, text: title }] },
      { type: "paragraph" as const, content: [{ type: "text" as const, text }] },
    ]),
  };
  return JSON.stringify(doc);
}

const TO_WRITE = "Section à rédiger avant la mise en ligne.";

const MENTIONS: Section[] = [
  ["Éditrice", "Élodie Duhayon, coach sportive et conseillère en nutrition, indépendante."],
  ["Hébergement", "Infomaniak Network SA, rue Eugène-Marziano 25, 1227 Les Acacias, Genève."],
  ["Propriété intellectuelle", "Les textes, photos et éléments graphiques de ce site appartiennent à Élodie Duhayon, sauf mention contraire. Toute reproduction demande son accord."],
  ["Responsabilité", TO_WRITE],
  ["Droit applicable", "Le droit suisse s'applique. Le for est à Lausanne."],
];

const PRIVACY: Section[] = [
  ["Responsable du traitement", "Élodie Duhayon, coach sportive et conseillère en nutrition, indépendante."],
  ["Données collectées", "Ton identité, tes coordonnées, les informations de tes réservations et, si la newsletter est activée, ton adresse e-mail d'inscription."],
  ["Finalités", TO_WRITE],
  ["Base légale", TO_WRITE],
  ["Durées de conservation", TO_WRITE],
  ["Destinataires et hébergement", "Tes données sont hébergées en Suisse, chez Infomaniak."],
  ["Mesure d'audience", "Le site peut mesurer son audience sans cookie, seulement si cette mesure est activée."],
  ["Tes droits", TO_WRITE],
  ["Contact", "Pour toute question sur tes données, écris à l'adresse indiquée sur la page Contact."],
];

const CGV: Section[] = [
  ["Objet", TO_WRITE],
  ["Prestations", "Les séances ont lieu en salle à Cugy, en extérieur ou en ligne."],
  ["Tarifs", "Les prix sont ceux affichés sur le site. Le tarif de lancement reste acquis pendant toute la durée de ton accompagnement."],
  ["Paiement", "Les prestations se paient d'avance, par QR-facture."],
  ["Validité des packs et des cartes", "Chaque pack et chaque carte a une durée de validité, indiquée sur la formule."],
  ["Annulation", "L'annulation est gratuite jusqu'à 24 heures avant la séance. Passé ce délai, la séance est due."],
  ["Circuit training", "La séance est confirmée à partir de 4 inscrits 24 heures avant. En cas d'orage, elle est reportée."],
  ["Assurances complémentaires", "Les prestations ne sont pas prises en charge par les assurances complémentaires."],
  ["Santé et responsabilité", TO_WRITE],
  ["Propriété des programmes", TO_WRITE],
  ["Litiges", TO_WRITE],
];

const G = "Pages légales" as const;

export const LEGAL_SETTINGS: SettingDef[] = [
  def(G, "legal.mentions", "richtext", "Mentions légales", legalDoc(MENTIONS)),
  def(G, "legal.privacy", "richtext", "Confidentialité", legalDoc(PRIVACY)),
  def(G, "legal.cgv", "richtext", "Conditions générales de vente", legalDoc(CGV)),
];
