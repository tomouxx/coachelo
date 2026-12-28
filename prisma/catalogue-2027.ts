import { z } from "zod";
import {
  bookingModeSchema,
  familyAccentSchema,
  familyKindSchema,
  placeSchema,
  type BookingMode,
  type FamilyAccent,
  type FamilyKind,
  type Place,
} from "../src/lib/catalog/types";

// Contenu de départ repris de la grille 2027 (specs/03 §7). Chargé une seule
// fois par prisma/seed.ts. Les clés `key` n'existent pas en base : elles ne
// servent qu'à relier `featured` et `entry` pendant le chargement.

export interface FormulaSeed {
  key: string;
  label: string;
  detail?: string;
  launchChf?: number | null; // francs entiers, convertis en centimes par le script
  fullChf?: number | null;
  installments?: number; // défaut 1
  unit?: string;
  priceText?: string;
  bookingMode: BookingMode;
  durationMin?: number; // obligatoire si bookingMode = "SLOT"
  visible?: boolean; // défaut true
  adminNote?: string;
}

export interface OfferSeed {
  slug: string;
  name: string;
  format: string;
  includes: string[];
  audience?: string;
  tag?: string;
  places: Place[];
  featured: string | null;
  formulas: FormulaSeed[];
}

export interface FamilySeed {
  slug: string;
  kind: FamilyKind;
  name: string;
  tagline: string;
  accent: FamilyAccent;
  entry: string | null;
  offers: OfferSeed[];
}

export type CatalogSeed = FamilySeed[];

/** Limite d'un champ sans `@db.Text` sous MySQL, que SQLite ne signale pas. */
const short = z.string().max(191);
const chf = z.number().int().nonnegative().nullable().optional();

const formulaSeed = z.object({
  key: z.string().min(1),
  label: short.min(1),
  detail: short.optional(),
  launchChf: chf,
  fullChf: chf,
  installments: z.number().int().min(1).optional(),
  unit: short.optional(),
  priceText: short.optional(),
  bookingMode: bookingModeSchema,
  durationMin: z.number().int().positive().optional(),
  visible: z.boolean().optional(),
  adminNote: z.string().optional(),
});

const offerSeed = z.object({
  slug: short.min(1),
  name: short.min(1),
  format: z.string(),
  includes: z.array(z.string().min(1)),
  audience: short.optional(),
  tag: short.optional(),
  places: z.array(placeSchema),
  featured: z.string().nullable(),
  formulas: z.array(formulaSeed),
});

const familySeed = z.object({
  slug: short.min(1),
  kind: familyKindSchema,
  name: short.min(1),
  tagline: z.string(),
  accent: familyAccentSchema,
  entry: z.string().nullable(),
  offers: z.array(offerSeed),
});

export const catalogSeedSchema: z.ZodType<CatalogSeed> = z.array(familySeed).superRefine((families, ctx) => {
  const keys = new Set<string>();
  const slugs = new Set<string>();
  families.forEach((family, fi) => {
    const familyKeys = new Set<string>();
    family.offers.forEach((offer, oi) => {
      if (slugs.has(offer.slug)) {
        ctx.addIssue({ code: "custom", path: [fi, "offers", oi, "slug"], message: `slug en double : ${offer.slug}` });
      }
      slugs.add(offer.slug);
      const offerKeys = new Set<string>();
      offer.formulas.forEach((formula, xi) => {
        const path = [fi, "offers", oi, "formulas", xi];
        if (keys.has(formula.key)) {
          ctx.addIssue({ code: "custom", path: [...path, "key"], message: `clé en double : ${formula.key}` });
        }
        keys.add(formula.key);
        offerKeys.add(formula.key);
        familyKeys.add(formula.key);
        if (formula.bookingMode === "SLOT" && formula.durationMin === undefined) {
          ctx.addIssue({ code: "custom", path: [...path, "durationMin"], message: "durée obligatoire pour SLOT" });
        }
      });
      if (offer.featured !== null && !offerKeys.has(offer.featured)) {
        ctx.addIssue({
          code: "custom",
          path: [fi, "offers", oi, "featured"],
          message: `formule inconnue dans l'offre : ${offer.featured}`,
        });
      }
    });
    if (family.entry !== null && !familyKeys.has(family.entry)) {
      ctx.addIssue({ code: "custom", path: [fi, "entry"], message: `formule inconnue dans la famille : ${family.entry}` });
    }
  });
});

const ANATIS_NOTE = "Tarif à confirmer par Anatis avant publication.";

export const CATALOGUE_2027: CatalogSeed = [
  {
    slug: "sport",
    kind: "FAMILY",
    name: "Sport",
    tagline: "En salle à Cugy, en ligne ou en petit groupe en extérieur.",
    accent: "dark",
    entry: "circuit-unite",
    offers: [
      {
        slug: "coaching-en-salle",
        name: "Coaching en salle",
        format: "Séances d'une heure en face à face, à l'Anatis Fitness Club de Cugy.",
        featured: "salle-pack-10",
        places: ["GYM"],
        includes: [
          "Bilan complet de départ",
          "Programme écrit",
          "10 séances d'1 h",
          "Valable 5 mois",
        ],
        formulas: [
          { key: "salle-decouverte", label: "Séance découverte", detail: "Entretien, test de condition physique, premiers exercices · 45 min", priceText: "Offerte", bookingMode: "SLOT", durationMin: 45 },
          { key: "salle-unite", label: "Séance à l'unité", detail: "1 h d'entraînement encadré", launchChf: 130, fullChf: 130, bookingMode: "REQUEST", visible: false, adminNote: ANATIS_NOTE },
          { key: "salle-pack-5", label: "Pack de 5 séances", detail: "5 séances d'1 h · valable 3 mois", launchChf: 625, fullChf: 625, bookingMode: "REQUEST", visible: false, adminNote: ANATIS_NOTE },
          { key: "salle-pack-10", label: "Pack de 10 séances", detail: "Bilan complet, programme écrit et 10 séances d'1 h · valable 5 mois", launchChf: 1200, fullChf: 1200, bookingMode: "REQUEST" },
        ],
      },
      {
        slug: "suivi-en-ligne",
        name: "Suivi en ligne",
        format: "Un cadre et un regard professionnel pour t'entraîner seule, sans rendez-vous fixe.",
        featured: "ligne-mensuel",
        places: ["ONLINE"],
        includes: [
          "Programme personnalisé, révisé chaque mois",
          "Correction de tes vidéos sous 48 h",
          "WhatsApp du lundi au vendredi",
          "Point téléphonique chaque semaine, 15 à 20 min",
          "Suivi de tes mesures et de tes performances",
        ],
        formulas: [
          { key: "ligne-bilan", label: "Bilan initial seul", detail: "Questionnaire, objectifs chiffrés et visio de 45 min. Offert dès 3 mois d'engagement.", launchChf: 100, fullChf: 120, bookingMode: "REQUEST" },
          { key: "ligne-mensuel", label: "Mensuel, sans engagement", detail: "Résiliable chaque mois", launchChf: 180, fullChf: 220, unit: "par mois", bookingMode: "REQUEST" },
          { key: "ligne-3-mois", label: "Engagement 3 mois", detail: "Payé en une fois", launchChf: 495, fullChf: 600, bookingMode: "REQUEST" },
          { key: "ligne-6-mois", label: "Engagement 6 mois", detail: "Payé en une fois", launchChf: 930, fullChf: 1140, bookingMode: "REQUEST" },
        ],
      },
      {
        slug: "circuit-training-exterieur",
        name: "Circuit training en extérieur",
        format: "Une heure en plein air à Poliez-Pittet, en petit groupe de 4 à 6 personnes.",
        featured: "circuit-carte-10",
        places: ["OUTDOOR"],
        includes: [
          "Renforcement, cardio et mobilité en circuit",
          "Adapté à chaque niveau",
          "Matériel fourni",
          "Séance d'essai offerte",
        ],
        formulas: [
          { key: "circuit-essai", label: "Séance d'essai", detail: "1 séance d'1 h", priceText: "Offerte", bookingMode: "SLOT", durationMin: 60 },
          { key: "circuit-unite", label: "Séance à l'unité", detail: "1 h", launchChf: 28, fullChf: 30, unit: "la séance", bookingMode: "REQUEST" },
          { key: "circuit-carte-10", label: "Carte de 10 séances", detail: "Valable 4 mois", launchChf: 240, fullChf: 260, bookingMode: "REQUEST" },
          { key: "circuit-trimestre", label: "Trimestre, 1 fois par semaine", detail: "12 séances, créneau fixe", launchChf: 270, fullChf: 290, bookingMode: "REQUEST" },
          { key: "circuit-prive", label: "Groupe privatisé", detail: "Amis, famille ou collègues · 4 à 6 personnes", launchChf: 180, fullChf: 200, unit: "la séance", bookingMode: "REQUEST" },
        ],
      },
    ],
  },
  {
    slug: "nutrition",
    kind: "FAMILY",
    name: "Nutrition",
    tagline: "Du conseil ponctuel à l'accompagnement suivi.",
    accent: "sage",
    entry: "bilan-75",
    offers: [
      {
        slug: "bilan-nutritionnel",
        name: "Bilan nutritionnel",
        format: "Une consultation complète et un plan écrit, sans engagement.",
        featured: "bilan-75",
        places: ["GYM", "ONLINE"],
        includes: [
          "Questionnaire et journal alimentaire sur 7 jours",
          "Consultation de 75 min",
          "Plan alimentaire personnalisé, papier et numérique",
          "Mesures corporelles et repères de départ",
          "Relecture à 3 semaines comprise",
        ],
        formulas: [
          { key: "bilan-75", label: "Bilan nutritionnel", detail: "75 min", launchChf: 120, fullChf: 150, bookingMode: "SLOT", durationMin: 75 },
          { key: "bilan-suivi", label: "Consultation de suivi seule", detail: "45 min", launchChf: 90, fullChf: 110, bookingMode: "REQUEST" },
          { key: "bilan-plan", label: "Plan alimentaire seul", detail: "Sans consultation", launchChf: 150, fullChf: 180, bookingMode: "REQUEST" },
        ],
      },
      {
        slug: "accompagnement-3-mois",
        name: "Accompagnement 3 mois",
        format: "Trois mois pour installer des habitudes qui tiennent.",
        featured: "accomp-une-fois",
        places: ["GYM", "ONLINE"],
        includes: [
          "Bilan nutritionnel complet en ouverture",
          "5 consultations de suivi de 45 min, toutes les deux semaines",
          "Plan réajusté à chaque étape",
          "WhatsApp pour les questions du quotidien",
          "Bilan final écrit",
        ],
        formulas: [
          { key: "accomp-une-fois", label: "Paiement en une fois", detail: "3 mois", launchChf: 490, fullChf: 590, bookingMode: "REQUEST" },
          { key: "accomp-3-fois", label: "Paiement en 3 mensualités", detail: "3 mois", launchChf: 175, fullChf: 210, installments: 3, bookingMode: "REQUEST" },
          { key: "accomp-prolongation", label: "Prolongation", detail: "3 mois supplémentaires", launchChf: 420, fullChf: 490, bookingMode: "REQUEST" },
        ],
      },
      {
        slug: "module-specialise",
        name: "Module spécialisé",
        format: "Six semaines sur un sujet précis : nutrition sportive, nutrition féminine ou nutrition seniors.",
        audience: "Sportive : dès 3 entraînements par semaine. Féminine : cycle, période périnatale, préménopause. Seniors : dès 60 ans.",
        featured: "module-6-semaines",
        places: ["GYM", "ONLINE"],
        includes: [
          "Bilan orienté de 90 min",
          "Plan dédié",
          "2 consultations de suivi",
          "WhatsApp",
        ],
        formulas: [
          { key: "module-6-semaines", label: "Module de 6 semaines", detail: "Une spécialisation au choix", launchChf: 330, fullChf: 390, bookingMode: "REQUEST" },
          { key: "module-ajout", label: "Ajout à un accompagnement en cours", detail: "Pour une personne déjà suivie en nutrition ou en hybride", launchChf: 190, fullChf: 230, bookingMode: "REQUEST" },
        ],
      },
    ],
  },
  {
    slug: "hybride",
    kind: "FAMILY",
    name: "Hybride",
    tagline: "Sport et nutrition travaillés ensemble.",
    accent: "rose",
    entry: "equilibre-complet",
    offers: [
      {
        slug: "equilibre",
        name: "Équilibre",
        format: "Six semaines pour poser les bases sur les deux terrains.",
        featured: "equilibre-complet",
        places: ["GYM"],
        includes: [
          "5 séances individuelles en salle à Cugy",
          "Bilan nutritionnel de 75 min",
          "Plan alimentaire personnalisé",
          "WhatsApp pendant les 6 semaines",
        ],
        formulas: [
          { key: "equilibre-complet", label: "Formule complète", detail: "6 semaines", launchChf: 680, fullChf: 720, bookingMode: "REQUEST" },
        ],
      },
      {
        slug: "transformation",
        name: "Transformation",
        format: "Douze semaines, la formule la plus complète.",
        tag: "Offre phare",
        featured: "transformation-une-fois",
        places: ["GYM"],
        includes: [
          "Bilan complet, condition physique, mesures et habitudes alimentaires",
          "10 séances individuelles en salle à Cugy",
          "Plan alimentaire et 2 consultations de suivi nutrition",
          "WhatsApp et programme pour les séances en autonomie",
          "Bilan final documenté",
        ],
        formulas: [
          { key: "transformation-une-fois", label: "Paiement en une fois", detail: "12 semaines", launchChf: 1390, fullChf: 1490, bookingMode: "REQUEST" },
          { key: "transformation-3-fois", label: "Paiement en 3 fois", detail: "Première mensualité avant la séance d'ouverture", launchChf: 465, fullChf: 500, installments: 3, bookingMode: "REQUEST" },
        ],
      },
      {
        slug: "hybride-a-distance",
        name: "Hybride à distance",
        format: "Trois mois en visio, par WhatsApp et par téléphone.",
        featured: "distance-une-fois",
        places: ["ONLINE"],
        includes: [
          "Suivi sport en ligne pendant 3 mois",
          "Bilan nutrition et 5 consultations en visio",
          "Correction de tes vidéos",
          "Point téléphonique chaque semaine",
        ],
        formulas: [
          { key: "distance-une-fois", label: "Paiement en une fois", detail: "3 mois", launchChf: 980, fullChf: 1090, bookingMode: "REQUEST" },
          { key: "distance-3-fois", label: "Paiement en 3 mensualités", detail: "3 mois", launchChf: 330, fullChf: 365, installments: 3, bookingMode: "REQUEST" },
        ],
      },
    ],
  },
  {
    slug: "a-la-carte",
    kind: "CARTE",
    name: "À la carte",
    tagline: "Des prestations ponctuelles, à réserver seules.",
    accent: "dark",
    entry: null,
    offers: [
      {
        slug: "prestations-a-la-carte",
        name: "Prestations à la carte",
        format: "",
        featured: null,
        places: [],
        includes: [],
        formulas: [
          { key: "carte-appel", label: "Appel découverte", detail: "20 min", priceText: "Offert", bookingMode: "SLOT", durationMin: 20 },
          { key: "carte-mesures", label: "Mesures corporelles seules", detail: "20 min", launchChf: 50, fullChf: 60, bookingMode: "REQUEST" },
          { key: "carte-journal", label: "Analyse de journal alimentaire", detail: "Rapport écrit, à distance, sans consultation", launchChf: 100, fullChf: 120, bookingMode: "REQUEST" },
          { key: "carte-visio", label: "Consultation en visio", detail: "30 min", launchChf: 60, fullChf: 70, bookingMode: "REQUEST" },
          { key: "carte-atelier", label: "Atelier nutrition en groupe", detail: "2 h · 8 à 12 personnes", launchChf: 45, fullChf: 55, unit: "par personne", bookingMode: "REQUEST" },
          { key: "carte-entreprise", label: "Séance d'entreprise sur site", detail: "1 h · jusqu'à 12 collaborateurs", launchChf: 280, fullChf: 320, bookingMode: "REQUEST" },
          { key: "carte-bon-cadeau", label: "Bon cadeau", detail: "Toute prestation · valable 12 mois", priceText: "Valeur au choix", bookingMode: "NONE" },
        ],
      },
    ],
  },
];
