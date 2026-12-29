// Photos de départ du dépôt (public/photos), affichées par `SiteImage` tant
// qu'aucune image n'est téléversée pour l'emplacement (specs/09 T8.5).

export type PhotoSlot =
  | "hero"
  | "manifesto-left"
  | "manifesto-right"
  | "portrait"
  | "place-gym"
  | "place-outdoor"
  | "place-online"
  | "nutrition"
  | "cta"
  | "family-sport"
  | "family-nutrition"
  | "family-hybride";

export interface Photo {
  src: string;
  width: number;
  height: number;
  alt: string;
}

const COMPETITION = "pendant une compétition de fitness en salle";

export const PHOTOS: Record<PhotoSlot, Photo> = {
  hero: {
    src: "/photos/accueil-ouverture.jpg",
    width: 1800,
    height: 1200,
    alt: `Élodie court sur la piste ${COMPETITION}, suivie de son coéquipier.`,
  },
  "manifesto-left": {
    src: "/photos/manifeste-gauche.jpg",
    width: 1200,
    height: 1800,
    alt: "Élodie avance, un sac lesté sur les épaules, sa coéquipière juste derrière elle.",
  },
  "manifesto-right": {
    src: "/photos/manifeste-droite.jpg",
    width: 1200,
    height: 1800,
    alt: "Élodie saute, un médecine-ball tenu à bout de bras, sous la verrière d'une grande halle.",
  },
  portrait: {
    src: "/photos/portrait.jpg",
    width: 1200,
    height: 1800,
    alt: "Élodie sourit, assise sur un rameur, les mains sur la poignée.",
  },
  "place-gym": {
    src: "/photos/lieu-salle.jpg",
    width: 1200,
    height: 1799,
    alt: "Élodie pousse un traîneau chargé de disques, le sourire aux lèvres.",
  },
  "place-outdoor": {
    src: "/photos/lieu-exterieur.jpg",
    width: 1200,
    height: 1800,
    alt: "Élodie tire sur les poignées d'un ergomètre sous une grande verrière ouverte sur le ciel.",
  },
  "place-online": {
    src: "/photos/lieu-en-ligne.jpg",
    width: 1200,
    height: 1800,
    alt: "Élodie, concentrée, saisit les poignées d'un ergomètre de ski.",
  },
  nutrition: {
    src: "/photos/methode-nutrition.jpg",
    width: 1200,
    height: 1800,
    alt: `Élodie travaille sur un ergomètre de ski ${COMPETITION}.`,
  },
  cta: {
    src: "/photos/appel-final.jpg",
    width: 1200,
    height: 1800,
    alt: "Élodie, les bras levés, vient de lancer un médecine-ball sous les arcades d'une grande halle.",
  },
  "family-sport": {
    src: "/photos/famille-sport.jpg",
    width: 1200,
    height: 1800,
    alt: `Élodie lance un médecine-ball vers une cible ${COMPETITION}.`,
  },
  "family-nutrition": {
    src: "/photos/famille-nutrition.jpg",
    width: 1200,
    height: 1800,
    alt: "Élodie, les bras tendus vers le haut, sous une charpente en bois.",
  },
  "family-hybride": {
    src: "/photos/famille-hybride.jpg",
    width: 1200,
    height: 1800,
    alt: "Élodie avance en fentes, un sac lesté sur les épaules, son coéquipier juste derrière.",
  },
};

const FAMILY_PHOTOS: Record<string, PhotoSlot> = {
  sport: "family-sport",
  nutrition: "family-nutrition",
  hybride: "family-hybride",
};

/** Emplacement de la photo de départ d'une famille, s'il en existe une. */
export function familyPhoto(slug: string): PhotoSlot | undefined {
  return Object.hasOwn(FAMILY_PHOTOS, slug) ? FAMILY_PHOTOS[slug] : undefined;
}

/**
 * Photo de départ de chaque réglage d'image : celle que le site affiche tant
 * qu'aucune image n'est téléversée. Le back-office la montre dans le champ,
 * pour qu'on sache quelle photo on remplace.
 */
const SETTING_PHOTOS: Record<string, PhotoSlot> = {
  "home.hero.image": "hero",
  "home.manifesto.imageLeft": "manifesto-left",
  "home.manifesto.imageRight": "manifesto-right",
  "home.places.gymImage": "place-gym",
  "home.places.outdoorImage": "place-outdoor",
  "home.places.onlineImage": "place-online",
  "home.nutrition.image": "nutrition",
  "home.about.image": "portrait",
  "home.cta.image": "cta",
  "about.hero.image": "portrait",
  "booking.image": "cta",
};

/**
 * Réglage d'image dont un autre reprend la photo tant qu'il est vide : la page
 * Réservation reprend la photo de l'appel final de l'accueil.
 */
export const INHERITED_IMAGE: Record<string, { from: string; note: string }> = {
  "booking.image": { from: "home.cta.image", note: "photo de l'appel final de l'accueil" },
};

/** Emplacement de la photo de départ d'un réglage d'image, s'il en existe une. */
export function settingPhoto(key: string): PhotoSlot | undefined {
  return Object.hasOwn(SETTING_PHOTOS, key) ? SETTING_PHOTOS[key] : undefined;
}
