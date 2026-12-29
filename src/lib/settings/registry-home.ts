import { def, type SettingDef } from "./types";

// Groupe « Accueil » (specs/06 §8.1).

const G = "Accueil" as const;

export const DEFAULT_HOME_FAQ: { q: string; a: string }[] = [
  {
    q: "Dois-je déjà avoir un bon niveau sportif ?",
    a: "Non. Chaque séance est adaptée à ton niveau, que tu reprennes après une pause ou que tu veuilles structurer ta progression.",
  },
  {
    q: "Où se passent les séances ?",
    a: "En salle à Cugy, en extérieur à Poliez-Pittet en petit groupe, ou en ligne. Tu choisis le cadre qui te convient.",
  },
  {
    q: "Que se passe-t-il si je dois annuler ?",
    a: "L'annulation est gratuite jusqu'à 24 heures avant la séance. Passé ce délai, la séance est due.",
  },
  {
    q: "Mon assurance complémentaire rembourse-t-elle les séances ?",
    a: "Non. Mes prestations ne sont pas prises en charge par les assurances complémentaires. Je préfère te le dire avant que tu réserves.",
  },
];

const CREDENTIALS = ["Infirmière diplômée", "Fitness Trainer certifiée FITSPRO", "Conseillère en nutrition"];

export const HOME_SETTINGS: SettingDef[] = [
  def(G, "home.hero.eyebrow", "text", "Ouverture, sur-titre", "Coach sportive & Nutrition · Cugy, Suisse"),
  def(G, "home.hero.title", "text", "Ouverture, titre", "Ton corps, à ton"),
  def(G, "home.hero.titleAccent", "text", "Ouverture, fin du titre en couleur", "rythme."),
  def(G, "home.hero.subtitle", "longtext", "Ouverture, sous-titre",
    "Coaching sportif et nutrition, en salle à Cugy, en extérieur et en ligne.", { maxLength: 160 }),
  def(G, "home.hero.ctaPrimary", "text", "Ouverture, bouton principal", "Réserver une séance"),
  def(G, "home.hero.ctaSecondary", "text", "Ouverture, bouton secondaire", "Appel découverte offert"),
  def(G, "home.hero.image", "image", "Ouverture, photo de fond", "", {
    help: "Photo plein écran derrière le titre, tout en haut de l'accueil.",
  }),
  def(G, "home.manifesto", "longtext", "Manifeste, phrase",
    "Je ne te vends pas un programme. Je t'apprends à écouter ton corps, puis à le faire progresser.",
    {
      maxLength: 200,
      help: "Entoure d'astérisques les mots à écrire en couleur : *écouter ton corps*. Sans astérisque, la fin de la phrase prend la couleur.",
    }),
  def(G, "home.manifesto.imageLeft", "image", "Manifeste, photo de gauche", "", {
    help: "Elle arrive par la gauche de l'écran et se pose à côté de la phrase.",
  }),
  def(G, "home.manifesto.imageRight", "image", "Manifeste, photo de droite", "", {
    help: "Elle arrive par la droite de l'écran et se pose à côté de la phrase.",
  }),

  def(G, "home.places.eyebrow", "text", "Lieux, sur-titre", "Où s'entraîner"),
  def(G, "home.places.title", "text", "Lieux, titre", "Trois façons de s'entraîner"),
  def(G, "home.places.gymText", "longtext", "Lieux, texte en salle",
    "Un espace équipé, calme et lumineux pour progresser en toute confiance."),
  def(G, "home.places.outdoorText", "longtext", "Lieux, texte en extérieur",
    "Au grand air et en petit groupe, pour travailler le souffle, la force et la mobilité."),
  def(G, "home.places.onlineText", "longtext", "Lieux, texte en ligne",
    "Ton suivi structuré et humain, où que tu sois."),
  def(G, "home.places.gymImage", "image", "Lieux, photo en salle", "", {
    help: "Première carte de « Trois façons de s'entraîner ».",
  }),
  def(G, "home.places.outdoorImage", "image", "Lieux, photo en extérieur", "", {
    help: "Deuxième carte de « Trois façons de s'entraîner ».",
  }),
  def(G, "home.places.onlineImage", "image", "Lieux, photo en ligne", "", {
    help: "Troisième carte de « Trois façons de s'entraîner ».",
  }),

  def(G, "home.offers.eyebrow", "text", "Offres, sur-titre", "Accompagnement"),
  def(G, "home.offers.title", "text", "Offres, titre", "Des offres pensées pour durer"),

  def(G, "home.nutrition.eyebrow", "text", "Nutrition, sur-titre", "Méthode"),
  def(G, "home.nutrition.title", "text", "Nutrition, titre", "La nutrition, moitié du chemin"),
  def(G, "home.nutrition.step1Title", "text", "Nutrition, étape 1, titre", "Bilan"),
  def(G, "home.nutrition.step1Text", "longtext", "Nutrition, étape 1, texte",
    "On fait le point sur ton rythme de vie, tes habitudes alimentaires et tes objectifs."),
  def(G, "home.nutrition.step2Title", "text", "Nutrition, étape 2, titre", "Plan"),
  def(G, "home.nutrition.step2Text", "longtext", "Nutrition, étape 2, texte",
    "Des repères concrets et simples, adaptés à ton quotidien, sans interdits ni pesée permanente."),
  def(G, "home.nutrition.step3Title", "text", "Nutrition, étape 3, titre", "Suivi"),
  def(G, "home.nutrition.step3Text", "longtext", "Nutrition, étape 3, texte",
    "On ajuste étape après étape selon ton énergie, tes séances et tes progrès."),
  def(G, "home.nutrition.image", "image", "Nutrition, photo de fond", "", {
    help: "Photo assombrie derrière les trois étapes de la méthode.",
  }),

  def(G, "home.about.eyebrow", "text", "À propos, sur-titre", "À propos"),
  def(G, "home.about.title", "text", "À propos, titre", "De soignante à coach"),
  def(G, "home.about.text", "longtext", "À propos, texte",
    "Pendant huit ans, j'ai exercé comme infirmière diplômée. Ce métier m'a appris à écouter, à observer le corps dans sa globalité et à accompagner chaque personne avec rigueur et bienveillance. Aujourd'hui, je mets cette expérience au service de ton entraînement et de ta nutrition."),
  def(G, "home.about.credentials", "list", "À propos, diplômes", CREDENTIALS.join("\n"), {
    help: "Un diplôme par ligne.",
  }),
  def(G, "home.about.linkLabel", "text", "À propos, lien", "Lire mon histoire"),
  def(G, "home.about.image", "image", "À propos, photo", "", {
    help: "Portrait à gauche du texte « À propos » de l'accueil.",
  }),

  def(G, "home.testimonials.eyebrow", "text", "Témoignages, sur-titre", "Témoignages"),

  def(G, "home.steps.eyebrow", "text", "Parcours, sur-titre", "Ton parcours"),
  def(G, "home.steps.title", "text", "Parcours, titre", "Comment ça se passe"),
  def(G, "home.steps.step1Title", "text", "Parcours, étape 1, titre", "Appel découverte"),
  def(G, "home.steps.step1Text", "longtext", "Parcours, étape 1, texte",
    "Un premier échange offert de 20 minutes pour faire connaissance et poser tes questions."),
  def(G, "home.steps.step2Title", "text", "Parcours, étape 2, titre", "Bilan & objectifs"),
  def(G, "home.steps.step2Text", "longtext", "Parcours, étape 2, texte",
    "On regarde ton point de départ, tes contraintes et ce que tu veux construire."),
  def(G, "home.steps.step3Title", "text", "Parcours, étape 3, titre", "Programme sur mesure"),
  def(G, "home.steps.step3Text", "longtext", "Parcours, étape 3, texte",
    "Des séances et des repères nutritionnels adaptés à ta réalité, à Cugy, dehors ou en ligne."),
  def(G, "home.steps.step4Title", "text", "Parcours, étape 4, titre", "Suivi & résultats"),
  def(G, "home.steps.step4Text", "longtext", "Parcours, étape 4, texte",
    "Des ajustements réguliers pour ancrer tes progrès dans la durée."),

  def(G, "home.faq.title", "text", "Questions, titre", "On répond à tes questions"),
  def(G, "home.faq.items", "faq", "Questions, liste", JSON.stringify(DEFAULT_HOME_FAQ)),

  def(G, "home.cta.title", "text", "Appel final, titre", "Prête à te"),
  def(G, "home.cta.titleAccent", "text", "Appel final, fin du titre en couleur", "lancer ?"),
  def(G, "home.cta.image", "image", "Appel final, photo de fond", "", {
    help: "Photo assombrie derrière le dernier titre de l'accueil.",
  }),
];
