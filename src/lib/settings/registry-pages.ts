import { def, type SettingDef } from "./types";

// Groupes « Offres », « À propos », « Contact » et « Réservation »
// (specs/06 §8.2 à §8.5).

const CONDITIONS = [
  "Les packs, les cartes et les accompagnements se paient d'avance, par QR-facture.",
  "L'annulation est gratuite jusqu'à 24 heures avant la séance. Passé ce délai, la séance est due.",
  "Chaque pack et chaque carte a une durée de validité, indiquée sur la formule.",
  "Circuit training : la séance est confirmée à partir de 4 inscrits 24 heures avant. En cas de pluie forte ou d'orage, elle est déplacée, pas perdue.",
  "Les prix affichés sont ceux que tu paies. Les prestations ne sont pas prises en charge par les assurances complémentaires.",
];

const CREDENTIALS = ["Infirmière diplômée", "Fitness Trainer certifiée FITSPRO", "Conseillère en nutrition"];

const TOPICS = [
  "Coaching sportif",
  "Nutrition",
  "Hybride",
  "Atelier ou séance d'entreprise",
  "Bon cadeau",
  "Autre",
];

const ONE_PER_LINE = "Un élément par ligne.";

const OFFERS: SettingDef[] = [
  def("Offres", "offers.hero.eyebrow", "text", "Ouverture, sur-titre", "Offres"),
  def("Offres", "offers.hero.title", "text", "Ouverture, titre", "Choisis ton"),
  def("Offres", "offers.hero.titleAccent", "text", "Ouverture, fin du titre en couleur", "chemin."),
  def("Offres", "offers.hero.subtitle", "longtext", "Ouverture, sous-titre",
    "Sport, nutrition, ou les deux. Trois familles, des formules claires et des prix annoncés."),
  def("Offres", "offers.launchNote", "text", "Tarif de lancement, mention",
    "Tarif de lancement jusqu'au {date}. Il reste acquis pendant toute la durée de ton accompagnement.",
    { maxLength: 160, help: "{date} est remplacé par la fin du tarif de lancement, en toutes lettres." }),
  def("Offres", "offers.carte.title", "text", "À la carte, titre", "À la carte"),
  def("Offres", "offers.carte.text", "longtext", "À la carte, texte",
    "Des prestations ponctuelles, pour un besoin précis ou pour offrir."),
  def("Offres", "offers.conditions.title", "text", "Conditions, titre", "Bon à savoir avant de réserver"),
  def("Offres", "offers.conditions.items", "list", "Conditions, liste", CONDITIONS.join("\n"), { help: ONE_PER_LINE }),
  def("Offres", "offers.cta.title", "text", "Appel final, titre", "Tu hésites ? On en parle 20 minutes."),
  def("Offres", "offers.cta.button", "text", "Appel final, bouton", "Appel découverte offert"),
];

const ABOUT_G = "À propos" as const;

const GALLERY_HELP = "Galerie « En images », en bas de la page. Sans aucune photo, la galerie n'apparaît pas.";

const ABOUT: SettingDef[] = [
  def(ABOUT_G, "about.hero.eyebrow", "text", "Ouverture, sur-titre", "À propos"),
  def(ABOUT_G, "about.hero.title", "text", "Ouverture, titre", "De soignante à"),
  def(ABOUT_G, "about.hero.titleAccent", "text", "Ouverture, fin du titre en couleur", "coach"),
  def(ABOUT_G, "about.hero.image", "image", "Ouverture, photo", "", {
    help: "Portrait à droite du titre, en haut de la page À propos.",
  }),
  def(ABOUT_G, "about.timeline.step1Title", "text", "Parcours, étape 1, titre", "L'hôpital"),
  def(ABOUT_G, "about.timeline.step1Text", "longtext", "Parcours, étape 1, texte",
    "Huit années comme infirmière diplômée, en gériatrie et en soins palliatifs. J'y ai appris à observer, à écouter et à respecter un corps."),
  def(ABOUT_G, "about.timeline.step2Title", "text", "Parcours, étape 2, titre", "Le déclic"),
  def(ABOUT_G, "about.timeline.step2Text", "longtext", "Parcours, étape 2, texte",
    "J'ai voulu agir plus tôt : accompagner avant de devoir réparer. Le mouvement et l'alimentation sont devenus mon terrain."),
  def(ABOUT_G, "about.timeline.step3Title", "text", "Parcours, étape 3, titre", "La formation"),
  def(ABOUT_G, "about.timeline.step3Text", "longtext", "Parcours, étape 3, texte",
    "Je me suis formée au coaching sportif et à la nutrition, avec la même exigence que pour mon premier métier."),
  def(ABOUT_G, "about.timeline.step4Title", "text", "Parcours, étape 4, titre", "Aujourd'hui"),
  def(ABOUT_G, "about.timeline.step4Text", "longtext", "Parcours, étape 4, texte",
    "Je t'accompagne en salle à Cugy, en extérieur et en ligne, à ton rythme."),
  def(ABOUT_G, "about.timeline.step5Title", "text", "Parcours, étape 5, titre", ""),
  def(ABOUT_G, "about.timeline.step5Text", "longtext", "Parcours, étape 5, texte", ""),
  def(ABOUT_G, "about.quote", "text", "Citation, texte", "Ton corps, ton histoire, ton rythme."),
  def(ABOUT_G, "about.values.title1", "text", "Valeur 1, titre", "Écoute"),
  def(ABOUT_G, "about.values.text1", "longtext", "Valeur 1, texte",
    "Je pars de toi : ton histoire, tes contraintes, ton énergie du moment."),
  def(ABOUT_G, "about.values.title2", "text", "Valeur 2, titre", "Rigueur"),
  def(ABOUT_G, "about.values.text2", "longtext", "Valeur 2, texte",
    "Des protocoles clairs, un suivi précis, la sécurité du mouvement d'abord."),
  def(ABOUT_G, "about.values.title3", "text", "Valeur 3, titre", "Bienveillance"),
  def(ABOUT_G, "about.values.text3", "longtext", "Valeur 3, texte",
    "Aucun jugement, aucune culpabilité. On avance sans se comparer."),
  def(ABOUT_G, "about.credentials", "list", "Diplômes, liste", CREDENTIALS.join("\n"), { help: ONE_PER_LINE }),
  def(ABOUT_G, "about.gallery.image1", "image", "Galerie, photo 1", "", { help: GALLERY_HELP }),
  def(ABOUT_G, "about.gallery.image2", "image", "Galerie, photo 2", "", { help: GALLERY_HELP }),
  def(ABOUT_G, "about.gallery.image3", "image", "Galerie, photo 3", "", { help: GALLERY_HELP }),
  def(ABOUT_G, "about.gallery.image4", "image", "Galerie, photo 4", "", { help: GALLERY_HELP }),
  def(ABOUT_G, "about.cta.title", "text", "Appel final, titre", "On se rencontre ?"),
];

const CONTACT: SettingDef[] = [
  def("Contact", "contactPage.title", "text", "Ouverture, titre", "Parlons de tes"),
  def("Contact", "contactPage.titleAccent", "text", "Ouverture, fin du titre en couleur", "objectifs"),
  def("Contact", "contactPage.intro", "longtext", "Ouverture, introduction",
    "Une question, une envie, un doute ? Écris-moi, je te réponds personnellement."),
  def("Contact", "contactPage.topics", "list", "Formulaire, sujets", TOPICS.join("\n"), { help: ONE_PER_LINE }),
  def("Contact", "contactPage.successText", "longtext", "Formulaire, message après envoi",
    "Merci, ton message est bien parti. Je te réponds dès que possible."),
  def("Contact", "contactPage.discoveryTitle", "text", "Appel découverte, titre",
    "Appel découverte de 20 minutes, offert"),
  def("Contact", "contactPage.discoveryText", "longtext", "Appel découverte, texte",
    "On fait connaissance, on parle de tes objectifs et on voit si on a envie de travailler ensemble. Sans engagement."),
  def("Contact", "contactPage.discoveryCta", "text", "Appel découverte, bouton", "Planifier mon appel"),
  def("Contact", "contactPage.mapEmbedUrl", "text", "Carte, adresse de la carte intégrée", "", {
    help: "Laissée vide, aucune carte n'est affichée.",
  }),
];

const BOOKING: SettingDef[] = [
  def("Réservation", "booking.title", "text", "Ouverture, titre", "Réserve ta"),
  def("Réservation", "booking.titleAccent", "text", "Ouverture, fin du titre en couleur", "séance"),
  def("Réservation", "booking.subtitle", "longtext", "Ouverture, sous-titre",
    "Choisis ta formule, puis un créneau ou envoie ta demande."),
  def("Réservation", "booking.image", "image", "Ouverture, photo de fond", "", {
    help: "Photo assombrie derrière le titre de la page Réservation. Sans photo ici, celle de l'appel final de l'accueil est reprise.",
  }),
  def("Réservation", "booking.slotNote", "longtext", "Parcours, mention des créneaux",
    "Ta demande de créneau est confirmée par e-mail par Élodie."),
  def("Réservation", "booking.requestNote", "longtext", "Parcours, mention des demandes",
    "Les packs et les accompagnements se paient d'avance. Envoie ta demande, Élodie te recontacte pour fixer le départ."),
  def("Réservation", "booking.successTitle", "text", "Confirmation, titre", "Ta demande est envoyée"),
  def("Réservation", "booking.successText", "longtext", "Confirmation, texte",
    "Un e-mail de confirmation vient de partir. Élodie te recontacte pour valider la suite."),
];

export const PAGE_SETTINGS: SettingDef[] = [...OFFERS, ...ABOUT, ...CONTACT, ...BOOKING];
