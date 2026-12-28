# Offres et tarifs

Lecture du catalogue, règles d'affichage des prix, calcul du tarif en vigueur
et contenu de départ repris de la grille 2027. Les modèles `OfferFamily`,
`Offer` et `Formula` sont dans `specs/02 §2`, les valeurs fermées dans
`specs/02 §3`. La mise en page des cartes est dans `specs/06`, les écrans
d'édition dans `specs/05`.

## 1. Objet

| Story | Sujet | Section |
|---|---|---|
| US-09 | trois niveaux famille, offre, formule | 2, 7 |
| US-10 | une entrée par famille avec un prix d'appel | 5 |
| US-11 | un prix en grand par offre, détail repliable | 3 |
| US-12, US-43 | lecture complète pour le back-office | 2 |
| US-13 | grille 2027 reprise telle quelle | 7 |
| US-15 | la méthode nutrition renvoie vers les formules nutrition | 7.3 |
| US-44 | passage automatique au tarif plein | 4 |
| US-45 | prestations à la carte | 3, 7.4 |

Le catalogue est lu par les pages publiques, par le parcours de réservation
(`specs/04`) et par le back-office. Il n'existe qu'une façon de choisir un
prix (`currentPrice`) et qu'une façon de l'écrire (`formatPrice`).

## 2. Contrat de lecture

```ts
// src/lib/catalog/types.ts
export interface PricingContext {
  today: string;        // YYYY-MM-DD, jour courant à Zurich
  launchUntil: string;  // réglage pricing.launchUntil
}

export interface FormulaView {
  id: string;
  label: string;
  detail: string;
  launchPriceCents: number | null;
  fullPriceCents: number | null;
  installments: number;
  unit: string;
  priceText: string;
  bookingMode: BookingMode;
  durationMin: number | null;
  sortOrder: number;
  visible: boolean;
  adminNote?: string;            // présent seulement en portée "admin"
}

export interface OfferView {
  id: string;
  slug: string;
  name: string;
  format: string;
  includes: string[];            // lignes non vides de Offer.includes
  description: RichDoc | null;   // specs/05 §7
  audience: string;
  tag: string;
  places: Place[];               // ordre fixe GYM, OUTDOOR, ONLINE
  imageId: string | null;
  featuredFormula: FormulaView | null;
  formulas: FormulaView[];
  sortOrder: number;
  visible: boolean;
}

export interface FamilyView {
  id: string;
  slug: string;
  kind: FamilyKind;
  name: string;
  tagline: string;
  accent: FamilyAccent;
  imageId: string | null;
  entryFormula: FormulaView | null;
  offers: OfferView[];
  sortOrder: number;
  visible: boolean;
}

export interface Catalog {
  families: FamilyView[];
  pricing: PricingContext;
}

export interface BookableFormula {
  formula: FormulaView;
  offer: { id: string; slug: string; name: string; places: Place[] };
  family: { id: string; slug: string; name: string; kind: FamilyKind };
}
```

```ts
// src/lib/catalog/queries.ts
export type CatalogScope = "public" | "admin";
export const getCatalog: (scope?: CatalogScope) => Promise<Catalog>;
export const getFamilyBySlug: (slug: string, scope?: CatalogScope) => Promise<FamilyView | null>;
export const getFormulaForBooking: (id: string) => Promise<BookableFormula | null>;
export const getPricingContext: (now?: Date) => Promise<PricingContext>;
```

`scope` vaut `"public"` par défaut. Les trois premières fonctions sont
enveloppées dans `cache()` de React (`specs/01 §3.1`). Hors d'un rendu React,
`cache()` n'a pas d'effet et la base est lue à chaque appel.

Algorithme de `getCatalog(scope)` :

1. Lire toutes les familles avec leurs offres et leurs formules en une
   requête Prisma (`include` imbriqué).
2. Trier les familles, les offres et les formules par `sortOrder` croissant,
   puis par `createdAt` croissant en cas d'égalité.
3. Portée `"public"` : retirer toute formule, offre ou famille dont `visible`
   vaut `false`, puis toute offre sans formule restante, puis toute famille
   sans offre restante.
4. Portée `"public"` : ne pas copier `adminNote` dans la vue. Le champ est
   absent de l'objet, pas vide.
5. `includes` : découper `Offer.includes` sur `\n`, retirer les espaces de
   bord et les lignes vides.
6. `places` : découper `Offer.places` sur la virgule, ne garder que les
   valeurs de `Place`, dans l'ordre `GYM`, `OUTDOOR`, `ONLINE`.
7. `description` : analyser le JSON avec le schéma de `specs/05 §7`. JSON
   invalide : `null`.
8. `featuredFormula` : la formule de l'offre dont l'identifiant vaut
   `featuredFormulaId`, si elle figure dans `formulas` après le filtrage.
   Sinon la première formule de `formulas`. Liste vide : `null`.
9. `entryFormula` : la formule dont l'identifiant vaut `entryFormulaId`, si
   elle figure dans une offre de la famille après le filtrage. Sinon `null`.
10. `pricing` : résultat de `getPricingContext()`.

`getFamilyBySlug` applique les mêmes étapes à une seule famille et renvoie
`null` si le slug n'existe pas ou si la famille est filtrée. Elle renvoie une
famille quel que soit son `kind` : le choix des pages qui existent est fait
dans `specs/06 §1`.

`getFormulaForBooking(id)` renvoie `null` si la formule n'existe pas ou si la
formule, son offre ou sa famille a `visible = false`. Elle ne juge pas
`bookingMode` : c'est l'appelant qui refuse `NONE` (`specs/04 §4.5`).

`getPricingContext(now)` renvoie
`{ today: todayInZurich(now), launchUntil: settings["pricing.launchUntil"] }`
(`specs/04 §2`, `specs/02 §4.2`).

## 3. Règles d'affichage

Composants de `src/components/offers` : `FamilyTabs`, `OfferCard`,
`PriceTag`, `FormulaTable`. Ils reçoivent des vues et un `PricingContext`, et
ne lisent jamais la base.

| Règle | Énoncé |
|---|---|
| RA-01 | Une carte d'offre affiche un seul prix en grand : `currentPrice(offer.featuredFormula, pricing)`. Sous le prix, une ligne reprend `featuredFormula.label`, suivi de `detail` s'il n'est pas vide, séparés par « · ». |
| RA-02 | La carte affiche `tag` s'il n'est pas vide, puis `name`, `format`, les lieux (`places`, libellés lus dans les réglages `places.gym`, `places.outdoor`, `places.online`) et la liste `includes`. |
| RA-03 | Quand l'offre a deux formules visibles ou plus, `FormulaTable` les liste toutes dans un élément `<details>` fermé, de résumé « Toutes les formules (n) ». Une ligne porte le libellé, le détail, le prix et une action. Avec une seule formule, le tableau n'est pas rendu. |
| RA-04 | Action d'une formule : `SLOT` ou `REQUEST` mène à `/reservation?formule=<id>`, `NONE` mène à `/contact?sujet=<label encodé>`. Le bouton de la carte porte « Réserver cette formule » et vise la formule mise en avant. Les lignes du tableau portent « Choisir », ou « Me contacter » pour `NONE`. |
| RA-05 | Pendant la période de lancement, quand le tarif plein est supérieur au tarif de lancement, le tarif plein est affiché barré à côté du prix et la mention « Tarif de lancement jusqu'au 30 avril 2027 » suit, avec la date de `pricing.launchUntil` écrite par `formatDay(day, "short")`. Tarifs identiques : ni prix barré ni mention. |
| RA-06 | Une formule dont les deux tarifs sont nuls affiche `priceText`, ou « Sur demande » si `priceText` est vide. |
| RA-07 | Une famille `CARTE` est rendue en liste simple sous les trois familles de la page `/offres` : une ligne par formule de chacune de ses offres, avec libellé, détail, prix et action. Pas de carte, pas de liste `includes`, pas de prix en grand. |
| RA-08 | Un élément masqué n'apparaît nulle part côté public : ni carte, ni ligne, ni choix dans la réservation, ni page `/offres/[famille]`. |
| RA-09 | Les codes internes de la grille (S1 à S3, N1 à N3, H1 à H3) ne figurent dans aucun nom, libellé ni slug. |
| RA-10 | Aucun composant ne calcule ni n'affiche d'écart de prix entre deux offres ou deux formules. Le seul prix barré est le tarif plein de la même formule. |
| RA-11 | `adminNote` n'est jamais passé à un composant public. |
| RA-12 | Une échéance multiple s'écrit « 3 × 175 CHF ». `unit`, s'il n'est pas vide, suit le prix en petit (« 180 CHF par mois »). |

## 4. `currentPrice` et `formatPrice`

```ts
// src/lib/catalog/pricing.ts  (aucun accès à la base, aucun import de React)
export interface PriceInput {
  launchPriceCents: number | null;
  fullPriceCents: number | null;
  installments: number;
  unit: string;
  priceText: string;
}

export interface DisplayPrice {
  tier: PriceTier;              // LAUNCH | FULL | NONE
  amountCents: number | null;   // montant d'une échéance
  totalCents: number | null;    // amountCents × installments
  text: string;                 // « 1 200 CHF », « 3 × 175 CHF », « Offerte », « Sur demande »
  unit: string;
  strikeText: string | null;    // tarif plein barré, période de lancement seulement
  launchUntil: string | null;   // renseigné quand strikeText l'est
}

export function isLaunchPeriod(ctx: PricingContext): boolean;
export function currentPrice(f: PriceInput, ctx: PricingContext): DisplayPrice;
export function formatPrice(cents: number): string;
export function entryPriceLabel(family: FamilyView, ctx: PricingContext): string | null;
```

Les deux tarifs d'une formule sont des montants par échéance. Le total dû
vaut le montant multiplié par `installments`.

### 4.1 `isLaunchPeriod`

1. `ctx.launchUntil` ne suit pas `YYYY-MM-DD` : `false`.
2. Sinon `ctx.today <= ctx.launchUntil`, en comparaison de chaînes. La date
   limite est incluse : le 30 avril 2027 est encore au tarif de lancement, le
   1er mai 2027 est au tarif plein.

### 4.2 `currentPrice`

1. `launch = f.launchPriceCents`, `full = f.fullPriceCents`.
2. Les deux sont nuls : renvoyer `tier: "NONE"`, `amountCents: null`,
   `totalCents: null`, `text` égal à `f.priceText` sans espaces de bord ou à
   `"Sur demande"` s'il est vide, `unit: ""`, `strikeText: null`,
   `launchUntil: null`.
3. Un seul est nul : il prend la valeur de l'autre.
4. `inLaunch = isLaunchPeriod(ctx)`. `amount = inLaunch ? launch : full`.
   `tier = inLaunch ? "LAUNCH" : "FULL"`.
5. `n = max(1, f.installments)`. `totalCents = amount × n`.
6. `amount` vaut 0 : `text` égal à `f.priceText` ou à `"Offert"` s'il est
   vide, `strikeText: null`. Fin.
7. `text = n > 1 ? "<n> × " + formatPrice(amount) : formatPrice(amount)`,
   avec une espace insécable U+00A0 de part et d'autre du signe `×`.
8. `strikeText` : si `inLaunch` et `launch < full`, le tarif plein écrit
   selon l'étape 7. Sinon `null`.
9. `launchUntil = strikeText ? ctx.launchUntil : null`. `unit = f.unit`.

### 4.3 `formatPrice`

Le format est écrit à la main, sans `Intl.NumberFormat`, pour ne pas dépendre
de la version d'ICU embarquée par Node.

1. `cents` n'est pas un entier ou est négatif : `InvalidAmount`.
2. `francs = Math.trunc(cents / 100)`, `rest = cents % 100`.
3. Grouper les chiffres de `francs` par trois depuis la droite, séparés par
   une espace fine insécable U+202F.
4. `rest` vaut 0 : `"<francs groupés> CHF"`. Sinon
   `"<francs groupés>.<rest sur deux chiffres> CHF"`, avec un point
   décimal, usage suisse pour les montants. Dans les deux cas, l'espace qui
   précède `CHF` est une espace insécable U+00A0.

### 4.4 Cas de test chiffrés

`tests/unit/pricing.test.ts`. Contexte par défaut :
`launchUntil = "2027-04-30"`. Les chaînes attendues portent les espaces de la
section 4.3 : U+202F entre les milliers, U+00A0 avant `CHF` et autour de `×`.
Le fichier de test les écrit avec des échappements Unicode, par exemple : `"1 200 CHF"`,
`"28 CHF"`, `"22.50 CHF"`, `"3 × 175 CHF"`. Le
tableau ci-dessous vise la lisibilité : pour les espaces, seule la règle de
la section 4.3 fait foi.

| Entrée | `today` | Attendu |
|---|---|---|
| `formatPrice(120000)` | | `"1 200 CHF"` |
| `formatPrice(2800)` | | `"28 CHF"` |
| `formatPrice(2250)` | | `"22.50 CHF"` |
| `formatPrice(1234567800)` | | `"12 345 678 CHF"` |
| `formatPrice(0)` | | `"0 CHF"` |
| `formatPrice(12.5)`, `formatPrice(-100)` | | lève `InvalidAmount` |
| 18000 / 22000, unité « par mois » | 2027-04-30 | `LAUNCH`, texte 180 CHF, barré 220 CHF, `launchUntil` 2027-04-30, `unit` « par mois » |
| 18000 / 22000 | 2027-05-01 | `FULL`, texte 220 CHF, `strikeText` nul |
| 120000 / 120000 | 2027-01-10 | `LAUNCH`, texte 1 200 CHF, `strikeText` nul |
| 17500 / 21000, `installments` 3 | 2027-02-01 | texte « 3 × 175 CHF », barré « 3 × 210 CHF », `totalCents` 52500 |
| nul / nul, `priceText` « Offerte » | 2027-02-01 | `NONE`, texte « Offerte », `totalCents` nul |
| nul / nul, `priceText` vide | 2027-02-01 | `NONE`, texte « Sur demande » |
| nul / 15000 | 2027-02-01 | `LAUNCH`, texte 150 CHF, `strikeText` nul |
| 22000 / 18000 (saisie inversée) | 2027-02-01 | `LAUNCH`, texte 220 CHF, `strikeText` nul |
| 18000 / 22000, `launchUntil` vide | 2027-02-01 | `FULL`, texte 220 CHF |

## 5. Prix d'appel d'une famille

Chaque famille de la page `/offres` et de l'accueil porte une mention
« dès … » (US-10). Élodie choisit la formule qui la fournit : c'est
`OfferFamily.entryFormulaId`, résolu en `FamilyView.entryFormula` (section 2,
étape 9).

`entryPriceLabel(family, ctx)` :

1. `family.entryFormula` est `null` : renvoyer `null`.
2. `p = currentPrice(family.entryFormula, ctx)`.
3. `p.amountCents` est nul ou vaut 0 : renvoyer `null`. Une mention « dès
   Offerte » n'a pas de sens.
4. Renvoyer `"dès " + p.text`, suivi d'une espace et de `p.unit` s'il n'est
   pas vide.

Une valeur `null` n'affiche aucune mention. Le prix d'appel ne porte jamais
de prix barré.

Valeurs de départ : Sport « dès 28 CHF la séance » (séance à l'unité de
circuit training), Nutrition « dès 120 CHF » (bilan nutritionnel), Hybride
« dès 680 CHF » (Équilibre), À la carte sans mention. Après le 30 avril 2027 :
30 CHF, 150 CHF, 720 CHF.

## 6. Erreurs

| Classe | Composant | Code | Message type |
|---|---|---|---|
| `InvalidAmount` | `formatPrice` | exception interne, 500 par `handle` | `Montant invalide : <valeur>` |
| `CatalogSeedInvalid` | `prisma/seed.ts` | code de sortie 1 | `Catalogue de départ invalide : <chemin> <message zod>` |

Une famille introuvable n'est pas une erreur : `getFamilyBySlug` renvoie
`null` et la page appelle `notFound()`. Les erreurs d'écriture du catalogue
(prix refusé, formule `SLOT` sans durée) sont dans `specs/05` et `specs/07 §5`.

## 7. Contenu de départ, catalogue 2027

Source : `../docs/CoachElo_Offres_et_tarifs_2027.pdf`, grille au 27 décembre
2026. Le contenu est chargé une seule fois par le script d'initialisation
(`specs/02 §6`, étape 3). Ensuite tout se modifie dans le back-office.

### 7.1 Forme du fichier

```ts
// prisma/catalogue-2027.ts
export interface FormulaSeed {
  key: string;                 // unique dans le fichier, sert aux références
  label: string;
  detail?: string;
  launchChf?: number | null;   // francs entiers, convertis en centimes par le script
  fullChf?: number | null;
  installments?: number;       // défaut 1
  unit?: string;
  priceText?: string;
  bookingMode: BookingMode;
  durationMin?: number;        // obligatoire si bookingMode = "SLOT"
  visible?: boolean;           // défaut true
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
  featured: string | null;     // key de la formule mise en avant
  formulas: FormulaSeed[];
}
export interface FamilySeed {
  slug: string;
  kind: FamilyKind;
  name: string;
  tagline: string;
  accent: FamilyAccent;
  entry: string | null;        // key de la formule du prix d'appel
  offers: OfferSeed[];
}
export type CatalogSeed = FamilySeed[];
export const CATALOGUE_2027: CatalogSeed;
export const catalogSeedSchema: z.ZodType<CatalogSeed>;
```

`sortOrder` est l'indice de l'élément dans son tableau. `catalogSeedSchema`
vérifie : clés uniques, `featured` et `entry` désignant une clé existante de
l'offre ou de la famille, `durationMin` présent pour `SLOT`, chaîne de
191 caractères au plus pour tout champ sans `@db.Text` (`name`, `label`,
`detail`, `unit`, `priceText`, `tag`, `audience`).

### 7.2 Familles

| slug | kind | name | tagline | accent | entry |
|---|---|---|---|---|---|
| `sport` | `FAMILY` | Sport | En salle à Cugy, en ligne ou en petit groupe en extérieur. | `dark` | `circuit-unite` |
| `nutrition` | `FAMILY` | Nutrition | Du conseil ponctuel à l'accompagnement suivi. | `sage` | `bilan-75` |
| `hybride` | `FAMILY` | Hybride | Sport et nutrition travaillés ensemble. | `rose` | `equilibre-complet` |
| `a-la-carte` | `CARTE` | À la carte | Des prestations ponctuelles, à réserver seules. | `dark` | nul |

### 7.3 Offres

Neuf offres dans les trois familles, plus une offre porteuse pour le groupe À
la carte, soit dix lignes `Offer`.

| Famille | slug | name | format | places | tag | featured |
|---|---|---|---|---|---|---|
| sport | `coaching-en-salle` | Coaching en salle | Séances d'une heure en face à face, à l'Anatis Fitness Club de Cugy. | `GYM` | | `salle-pack-10` |
| sport | `suivi-en-ligne` | Suivi en ligne | Un cadre et un regard professionnel pour t'entraîner seule, sans rendez-vous fixe. | `ONLINE` | | `ligne-mensuel` |
| sport | `circuit-training-exterieur` | Circuit training en extérieur | Une heure en plein air à Poliez-Pittet, en petit groupe de 4 à 6 personnes. | `OUTDOOR` | | `circuit-carte-10` |
| nutrition | `bilan-nutritionnel` | Bilan nutritionnel | Une consultation complète et un plan écrit, sans engagement. | `GYM`, `ONLINE` | | `bilan-75` |
| nutrition | `accompagnement-3-mois` | Accompagnement 3 mois | Trois mois pour installer des habitudes qui tiennent. | `GYM`, `ONLINE` | | `accomp-une-fois` |
| nutrition | `module-specialise` | Module spécialisé | Six semaines sur un sujet précis : nutrition sportive, nutrition féminine ou nutrition seniors. | `GYM`, `ONLINE` | | `module-6-semaines` |
| hybride | `equilibre` | Équilibre | Six semaines pour poser les bases sur les deux terrains. | `GYM` | | `equilibre-complet` |
| hybride | `transformation` | Transformation | Douze semaines, la formule la plus complète. | `GYM` | Offre phare | `transformation-une-fois` |
| hybride | `hybride-a-distance` | Hybride à distance | Trois mois en visio, par WhatsApp et par téléphone. | `ONLINE` | | `distance-une-fois` |
| a-la-carte | `prestations-a-la-carte` | Prestations à la carte | (vide) | (aucun) | | nul |

`audience` n'est renseigné que pour `module-specialise` : « Sportive : dès 3
entraînements par semaine. Féminine : cycle, période périnatale,
préménopause. Seniors : dès 60 ans. »

Listes `includes`, dans l'ordre :

- `coaching-en-salle` : Bilan complet de départ. Programme écrit. 10 séances
  d'1 h. Valable 5 mois.
- `suivi-en-ligne` : Programme personnalisé, révisé chaque mois. Correction
  de tes vidéos sous 48 h. WhatsApp du lundi au vendredi. Point téléphonique
  chaque semaine, 15 à 20 min. Suivi de tes mesures et de tes performances.
- `circuit-training-exterieur` : Renforcement, cardio et mobilité en circuit.
  Adapté à chaque niveau. Matériel fourni. Séance d'essai offerte.
- `bilan-nutritionnel` : Questionnaire et journal alimentaire sur 7 jours.
  Consultation de 75 min. Plan alimentaire personnalisé, papier et numérique.
  Mesures corporelles et repères de départ. Relecture à 3 semaines comprise.
- `accompagnement-3-mois` : Bilan nutritionnel complet en ouverture.
  5 consultations de suivi de 45 min, toutes les deux semaines. Plan réajusté
  à chaque étape. WhatsApp pour les questions du quotidien. Bilan final écrit.
- `module-specialise` : Bilan orienté de 90 min. Plan dédié. 2 consultations
  de suivi. WhatsApp.
- `equilibre` : 5 séances individuelles en salle à Cugy. Bilan nutritionnel
  de 75 min. Plan alimentaire personnalisé. WhatsApp pendant les 6 semaines.
- `transformation` : Bilan complet, condition physique, mesures et habitudes
  alimentaires. 10 séances individuelles en salle à Cugy. Plan alimentaire et
  2 consultations de suivi nutrition. WhatsApp et programme pour les séances
  en autonomie. Bilan final documenté.
- `hybride-a-distance` : Suivi sport en ligne pendant 3 mois. Bilan nutrition
  et 5 consultations en visio. Correction de tes vidéos. Point téléphonique
  chaque semaine.
- `prestations-a-la-carte` : liste vide.

Chaque phrase terminée par un point ci-dessus est un élément de la liste, écrit
sans le point final.

Les étapes « Bilan », « Plan » et « Suivi » de la méthode nutrition (US-15)
pointent vers `/offres/nutrition` : « Bilan » et « Plan » sur l'ancre
`#bilan-nutritionnel`, « Suivi » sur l'ancre `#accompagnement-3-mois`.
L'ancre d'une carte d'offre est son slug.

### 7.4 Formules

Montants en francs. `×` est `installments` (1 si vide). Mode `R` pour
`REQUEST`, `S` pour `SLOT` suivi de la durée en minutes, `N` pour `NONE`.
Toutes les formules sont visibles sauf mention.

Sport :

| Offre | key | label | detail | Lancement | Plein | × | unit | priceText | Mode |
|---|---|---|---|---|---|---|---|---|---|
| coaching-en-salle | `salle-decouverte` | Séance découverte | Entretien, test de condition physique, premiers exercices · 45 min | | | | | Offerte | S 45 |
| coaching-en-salle | `salle-unite` | Séance à l'unité | 1 h d'entraînement encadré | 130 | 130 | | | | R, masquée |
| coaching-en-salle | `salle-pack-5` | Pack de 5 séances | 5 séances d'1 h · valable 3 mois | 625 | 625 | | | | R, masquée |
| coaching-en-salle | `salle-pack-10` | Pack de 10 séances | Bilan complet, programme écrit et 10 séances d'1 h · valable 5 mois | 1200 | 1200 | | | | R |
| suivi-en-ligne | `ligne-bilan` | Bilan initial seul | Questionnaire, objectifs chiffrés et visio de 45 min. Offert dès 3 mois d'engagement. | 100 | 120 | | | | R |
| suivi-en-ligne | `ligne-mensuel` | Mensuel, sans engagement | Résiliable chaque mois | 180 | 220 | | par mois | | R |
| suivi-en-ligne | `ligne-3-mois` | Engagement 3 mois | Payé en une fois | 495 | 600 | | | | R |
| suivi-en-ligne | `ligne-6-mois` | Engagement 6 mois | Payé en une fois | 930 | 1140 | | | | R |
| circuit-training-exterieur | `circuit-essai` | Séance d'essai | 1 séance d'1 h | | | | | Offerte | S 60 |
| circuit-training-exterieur | `circuit-unite` | Séance à l'unité | 1 h | 28 | 30 | | la séance | | R |
| circuit-training-exterieur | `circuit-carte-10` | Carte de 10 séances | Valable 4 mois | 240 | 260 | | | | R |
| circuit-training-exterieur | `circuit-trimestre` | Trimestre, 1 fois par semaine | 12 séances, créneau fixe | 270 | 290 | | | | R |
| circuit-training-exterieur | `circuit-prive` | Groupe privatisé | Amis, famille ou collègues · 4 à 6 personnes | 180 | 200 | | la séance | | R |

`salle-unite` et `salle-pack-5` sont créées avec `visible = false` et
`adminNote = "Tarif à confirmer par Anatis avant publication."`
(`specs/00 §7`).

Nutrition :

| Offre | key | label | detail | Lancement | Plein | × | unit | priceText | Mode |
|---|---|---|---|---|---|---|---|---|---|
| bilan-nutritionnel | `bilan-75` | Bilan nutritionnel | 75 min | 120 | 150 | | | | S 75 |
| bilan-nutritionnel | `bilan-suivi` | Consultation de suivi seule | 45 min | 90 | 110 | | | | R |
| bilan-nutritionnel | `bilan-plan` | Plan alimentaire seul | Sans consultation | 150 | 180 | | | | R |
| accompagnement-3-mois | `accomp-une-fois` | Paiement en une fois | 3 mois | 490 | 590 | | | | R |
| accompagnement-3-mois | `accomp-3-fois` | Paiement en 3 mensualités | 3 mois | 175 | 210 | 3 | | | R |
| accompagnement-3-mois | `accomp-prolongation` | Prolongation | 3 mois supplémentaires | 420 | 490 | | | | R |
| module-specialise | `module-6-semaines` | Module de 6 semaines | Une spécialisation au choix | 330 | 390 | | | | R |
| module-specialise | `module-ajout` | Ajout à un accompagnement en cours | Pour une personne déjà suivie en nutrition ou en hybride | 190 | 230 | | | | R |

Hybride :

| Offre | key | label | detail | Lancement | Plein | × | unit | priceText | Mode |
|---|---|---|---|---|---|---|---|---|---|
| equilibre | `equilibre-complet` | Formule complète | 6 semaines | 680 | 720 | | | | R |
| transformation | `transformation-une-fois` | Paiement en une fois | 12 semaines | 1390 | 1490 | | | | R |
| transformation | `transformation-3-fois` | Paiement en 3 fois | Première mensualité avant la séance d'ouverture | 465 | 500 | 3 | | | R |
| hybride-a-distance | `distance-une-fois` | Paiement en une fois | 3 mois | 980 | 1090 | | | | R |
| hybride-a-distance | `distance-3-fois` | Paiement en 3 mensualités | 3 mois | 330 | 365 | 3 | | | R |

À la carte (offre `prestations-a-la-carte`) :

| key | label | detail | Lancement | Plein | unit | priceText | Mode |
|---|---|---|---|---|---|---|---|
| `carte-appel` | Appel découverte | 20 min | | | | Offert | S 20 |
| `carte-mesures` | Mesures corporelles seules | 20 min | 50 | 60 | | | R |
| `carte-journal` | Analyse de journal alimentaire | Rapport écrit, à distance, sans consultation | 100 | 120 | | | R |
| `carte-visio` | Consultation en visio | 30 min | 60 | 70 | | | R |
| `carte-atelier` | Atelier nutrition en groupe | 2 h · 8 à 12 personnes | 45 | 55 | par personne | | R |
| `carte-entreprise` | Séance d'entreprise sur site | 1 h · jusqu'à 12 collaborateurs | 280 | 320 | | | R |
| `carte-bon-cadeau` | Bon cadeau | Toute prestation · valable 12 mois | | | | Valeur au choix | N |

Total : 4 familles, 10 offres, 33 formules, dont 4 en `SLOT`
(`salle-decouverte`, `circuit-essai`, `bilan-75`, `carte-appel`), 1 en `NONE`
et 2 masquées.

Écarts voulus avec la grille : aucune mention du domicile (la grille propose
les consultations de nutrition à domicile), aucun montant d'économie sur les
formules hybrides, trois spécialisations pour le module, et aucune des
informations internes (revenu horaire, rétrocession, règles de remise).

### 7.5 Chargement par le script

1. Valider `CATALOGUE_2027` avec `catalogSeedSchema`. Échec :
   `CatalogSeedInvalid`, code de sortie 1, rien n'est écrit.
2. Dans une transaction, créer les familles, puis les offres, puis les
   formules, avec `launchPriceCents = launchChf × 100` et
   `fullPriceCents = fullChf × 100` (nul si absent), `includes` joint par
   `\n`, `places` joint par des virgules.
3. Tenir une table `key → id` des formules créées, puis renseigner
   `Offer.featuredFormulaId` et `OfferFamily.entryFormulaId`.
4. Ne créer aucune ligne `PriceHistory`.

## 8. Tests

| Fichier | Cas |
|---|---|
| `tests/unit/pricing.test.ts` | table de la section 4.4, `isLaunchPeriod` aux deux bornes, `entryPriceLabel` : formule nulle, formule offerte, « dès 28 CHF la séance », « dès 3 × 175 CHF » |
| `tests/unit/catalogue-2027.test.ts` | `catalogSeedSchema` accepte `CATALOGUE_2027`. 4 familles, 10 offres, 33 formules. Exactement 4 formules `SLOT`, avec les durées 45, 60, 75 et 20. Exactement 2 formules masquées, toutes deux avec une `adminNote`. Aucune chaîne ne contient « domicile » sans tenir compte de la casse. Aucun `name`, `label` ni `slug` ne correspond à `/\b[SNH][1-3]\b/`. Une clé `featured` inconnue fait échouer le schéma |
| `tests/integration/catalog-queries.test.ts` | sur une base chargée par le script : la portée publique ne contient ni `salle-unite` ni `salle-pack-5`, et aucune vue n'a de propriété `adminNote`. La portée `admin` les contient. Masquer la formule mise en avant fait retomber `featuredFormula` sur la première formule visible. Masquer la formule d'entrée donne `entryFormula = null`. Masquer toutes les formules d'une offre la retire de la vue publique. `getFormulaForBooking` renvoie `null` pour une formule masquée, pour une offre masquée et pour un identifiant inconnu |

## 9. Ce qu'un implémenteur doit garder en tête

- `currentPrice` est le seul endroit qui compare une date à
  `pricing.launchUntil`. Une page qui a besoin du tarif appelle
  `currentPrice`, jamais `launchPriceCents` directement.
- Les deux tarifs sont des montants par échéance. Le total d'une formule en
  trois fois est `totalCents`, et c'est lui qui va dans `Booking.priceCents`.
- `formatPrice` produit U+202F entre les milliers et U+00A0 avant `CHF`. Un
  test qui compare avec une espace ordinaire échoue, et c'est voulu.
- La comparaison de jours se fait sur des chaînes `YYYY-MM-DD`. Aucun objet
  `Date` dans `pricing.ts`.
- Le filtrage des éléments masqués se fait dans `queries.ts`, une fois. Un
  composant public n'a jamais à tester `visible`.
- `adminNote` est absent des vues publiques, pas vide. Ne pas le rajouter par
  étalement d'objet (`{ ...formula }`).
- Les clés `key` du fichier de départ n'existent pas en base. Elles ne
  servent qu'à relier `featured` et `entry` pendant le chargement.
- Un champ sans `@db.Text` est limité à 191 caractères sous MySQL. SQLite ne
  le signale pas : la limite est vérifiée par zod.
- Le fichier de départ ne contient ni le mot « domicile », ni les codes S1 à
  H3, ni aucun chiffre de pilotage interne de la grille.
