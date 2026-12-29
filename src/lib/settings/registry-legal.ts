import type { RichDoc } from "@/lib/richtext/schema";
import { def, type SettingDef } from "./types";

// Groupe « Pages légales » (specs/06 §8.6, specs/09 T8.4). Chaque défaut est
// un document de texte riche : un titre par élément du plan, suivi d'un ou
// plusieurs paragraphes. Le nom et les coordonnées de l'éditrice ne sont pas
// écrits ici : les pages les lisent dans les réglages `brand.*` et
// `contact.*` et les affichent dans un bloc « Coordonnées ».

type Section = [title: string, ...paragraphs: string[]];

function legalDoc(sections: Section[]): string {
  const doc: RichDoc = {
    type: "doc",
    content: sections.flatMap(([title, ...paragraphs]) => [
      { type: "heading" as const, attrs: { level: 3 as const }, content: [{ type: "text" as const, text: title }] },
      ...paragraphs.map((text) => ({ type: "paragraph" as const, content: [{ type: "text" as const, text }] })),
    ]),
  };
  return JSON.stringify(doc);
}

const MENTIONS: Section[] = [
  [
    "Éditrice",
    "Ce site est édité par une coach sportive et conseillère en nutrition indépendante.",
    "Son nom et ses coordonnées figurent dans le bloc « Coordonnées », en haut de cette page.",
  ],
  ["Hébergement", "Le site est hébergé par Infomaniak Network SA, à Genève, en Suisse."],
  [
    "Propriété intellectuelle",
    "Les textes, les photos et les éléments graphiques de ce site appartiennent à l'éditrice, sauf mention contraire.",
    "Toute reproduction, même partielle, demande son accord écrit.",
  ],
  [
    "Responsabilité",
    "Les informations de ce site sont données à titre indicatif. Elles sont relues avec soin, mais elles peuvent contenir des erreurs ou ne plus être à jour.",
    "Elles ne remplacent pas un avis médical. Avant de commencer une activité physique ou de changer ton alimentation, parles-en à ton médecin en cas de doute.",
    "Les liens vers d'autres sites sont donnés pour t'aider. Leur contenu ne dépend pas de l'éditrice.",
  ],
  ["Droit applicable", "Ce site et son utilisation sont soumis au droit suisse."],
];

const PRIVACY: Section[] = [
  [
    "Responsable du traitement",
    "La personne qui édite ce site est responsable de tes données. Son nom et ses coordonnées figurent dans le bloc « Coordonnées », en haut de cette page.",
  ],
  [
    "Données collectées",
    "Quand tu réserves une séance ou envoies une demande : ton prénom, ton nom, ton e-mail, ton téléphone, la formule et le créneau choisis, et ce que tu écris sur ton objectif ou dans ton message.",
    "Quand tu utilises le formulaire de contact : ton prénom, ton e-mail, ton message et, si tu les donnes, ton nom, ton téléphone et le sujet choisi.",
    "Si la newsletter est proposée et que tu t'y inscris : ton adresse e-mail.",
    "Ton adresse IP sert aussi à limiter les envois abusifs des formulaires.",
  ],
  [
    "Finalités",
    "Tes données servent à répondre à ta demande, à organiser tes séances et ton accompagnement, et à t'envoyer les e-mails de confirmation.",
    "Si tu t'es inscrite à la newsletter, ton adresse sert aussi à te l'envoyer.",
    "Tes données ne sont ni vendues ni utilisées pour de la publicité.",
  ],
  [
    "Base légale",
    "Tu transmets ces données toi-même, quand tu envoies un formulaire et coches la case d'accord. Elles ne servent qu'aux finalités décrites ci-dessus.",
  ],
  [
    "Durée de conservation",
    "Tes données sont gardées le temps de traiter ta demande et de suivre ton accompagnement. Elles sont ensuite effacées, sauf si une obligation légale demande de les garder plus longtemps.",
    "Tu peux te désinscrire de la newsletter à tout moment.",
  ],
  [
    "Destinataires et hébergement",
    "Le site et sa base de données sont hébergés en Suisse, chez Infomaniak.",
    "Tes données ne sont lues que par les personnes qui gèrent le site. Elles ne sont transmises à aucun autre service, sauf ton adresse e-mail à Brevo, le service qui gère la liste d'envoi, si tu t'inscris à la newsletter.",
  ],
  [
    "Mesure d'audience",
    "Le site compte lui-même ses visites, sans cookie et sans service extérieur. Il ne garde que des totaux par jour : nombre de visites, pages vues, site de provenance, type d'appareil. Aucune adresse IP ni aucun identifiant n'est enregistré, et rien ne permet de te reconnaître d'une visite à l'autre.",
    "Si ton navigateur envoie le signal « Ne pas me suivre », ta visite n'est pas comptée.",
    "Une phrase en bas de chaque page le signale et renvoie ici.",
  ],
  [
    "Tes droits",
    "La loi fédérale sur la protection des données (LPD) te permet de demander quelles données te concernent, de les faire corriger et de les faire effacer.",
  ],
  [
    "Contact",
    "Pour exercer tes droits ou poser une question sur tes données, écris à l'adresse e-mail indiquée dans le bloc « Coordonnées », en haut de cette page.",
  ],
];

const CGV: Section[] = [
  [
    "Objet",
    "Ces conditions s'appliquent aux prestations de coaching sportif et de nutrition réservées sur ce site ou directement auprès de la coach.",
    "Réserver une prestation, c'est accepter ces conditions.",
  ],
  ["Prestations", "Les séances ont lieu en salle à Cugy, en extérieur ou en ligne, selon la formule choisie."],
  [
    "Tarifs",
    "Les prix sont ceux affichés sur le site au moment de la réservation. Ils sont en francs suisses (CHF). Aucune TVA n'est facturée en plus.",
    "Le tarif de lancement reste acquis pendant toute la durée de ton accompagnement.",
  ],
  [
    "Paiement",
    "Les packs, les cartes et les accompagnements se paient d'avance, par QR-facture. Aucun paiement ne se fait sur le site.",
  ],
  [
    "Validité des packs et des cartes",
    "Chaque pack et chaque carte est valable jusqu'à une date précise, calculée selon la durée indiquée sur la formule.",
  ],
  [
    "Annulation",
    "L'annulation est gratuite jusqu'à 24 heures avant la séance. Passé ce délai, la séance est due.",
    "Pour annuler, utilise les coordonnées de la page Contact.",
  ],
  [
    "Circuit training",
    "La séance est confirmée à partir de 4 inscrits, 24 heures avant.",
    "En cas de pluie forte ou d'orage, elle est reportée, pas perdue.",
  ],
  [
    "Assurances complémentaires",
    "Les prestations ne sont pas prises en charge par les assurances complémentaires.",
  ],
  [
    "Santé et contre-indications",
    "Avant la première séance, signale tout problème de santé, toute blessure, une grossesse ou un traitement en cours.",
    "En cas de contre-indication médicale, ou de doute, demande l'avis de ton médecin avant de commencer. La séance est alors adaptée ou reportée.",
  ],
  [
    "Propriété des programmes",
    "Les programmes d'entraînement et les plans nutrition remis sont faits pour toi. Ils restent la propriété de la coach et ne se partagent pas sans son accord.",
  ],
  [
    "Litiges",
    "En cas de désaccord, on cherche d'abord une solution ensemble, à l'amiable.",
    "Ces conditions sont soumises au droit suisse.",
  ],
];

const G = "Pages légales" as const;

/** Aide commune des trois textes, affichée sous le champ du back-office. */
export const LEGAL_HELP =
  "Texte modèle. Fais-le relire par une personne compétente en droit suisse avant la mise en ligne publique du site. Ton nom et tes coordonnées viennent de l'onglet Identité.";

export const LEGAL_SETTINGS: SettingDef[] = [
  def(G, "legal.mentions", "richtext", "Mentions légales", legalDoc(MENTIONS), { help: LEGAL_HELP }),
  def(G, "legal.privacy", "richtext", "Confidentialité", legalDoc(PRIVACY), { help: LEGAL_HELP }),
  def(G, "legal.cgv", "richtext", "Conditions générales de vente", legalDoc(CGV), { help: LEGAL_HELP }),
];
