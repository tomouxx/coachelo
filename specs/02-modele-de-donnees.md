# Modèle de données

Schéma de la base, valeurs fermées, registre des réglages et règles du script
d'initialisation. Le schéma Prisma de la section 2 fait foi : les autres
documents l'expliquent sans le reformuler.

## 1. Conventions

- Les montants sont des entiers en centimes de franc suisse (`…Cents`).
  `120000` vaut 1 200 CHF.
- Un jour civil est une chaîne `YYYY-MM-DD`, à l'heure de Zurich. Une heure
  de la journée est un entier de minutes depuis minuit (`…Min`).
- Les instants (`DateTime`) sont en UTC.
- Les valeurs fermées sont des `String` validées par zod (section 3). Le
  schéma n'utilise ni `enum` ni `Json` (`specs/00 §4.11`).
- Un texte multi-lignes « un élément par ligne » est une `String` séparée
  par `\n`. Les lignes vides sont ignorées à la lecture.
- Identifiants : `cuid()` sauf mention contraire.

## 2. Schéma Prisma

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  name         String
  passwordHash String
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}

model OfferFamily {
  id             String   @id @default(cuid())
  slug           String   @unique            // sport | nutrition | hybride | a-la-carte
  kind           String   @default("FAMILY") // FamilyKind
  name           String
  tagline        String   @db.Text
  accent         String   @default("dark")   // FamilyAccent
  imageId        String?
  entryFormulaId String?                     // formule dont le prix sert de « dès … »
  sortOrder      Int      @default(0)
  visible        Boolean  @default(true)
  offers         Offer[]
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
}

model Offer {
  id                String      @id @default(cuid())
  familyId          String
  family            OfferFamily @relation(fields: [familyId], references: [id], onDelete: Cascade)
  slug              String      @unique
  name              String
  format            String      @db.Text     // une phrase sous le nom
  includes          String      @db.Text     // un élément par ligne
  description       String?     @db.Text     // document de texte riche, JSON
  audience          String      @default("") // « Pour qui »
  tag               String      @default("") // ex. « Offre phare »
  places            String      @default("") // Place séparés par des virgules
  imageId           String?
  featuredFormulaId String?
  sortOrder         Int         @default(0)
  visible           Boolean     @default(true)
  formulas          Formula[]
  createdAt         DateTime    @default(now())
  updatedAt         DateTime    @updatedAt

  @@index([familyId, sortOrder])
}

model Formula {
  id               String         @id @default(cuid())
  offerId          String
  offer            Offer          @relation(fields: [offerId], references: [id], onDelete: Cascade)
  label            String
  detail           String         @default("")
  launchPriceCents Int?
  fullPriceCents   Int?
  installments     Int            @default(1)  // 3 = « 3 × … »
  unit             String         @default("") // ex. « par mois », « la séance »
  priceText        String         @default("") // affiché quand les deux prix sont nuls
  bookingMode      String         @default("REQUEST") // BookingMode
  durationMin      Int?                        // obligatoire si bookingMode = SLOT
  adminNote        String         @default("") @db.Text // jamais affiché au public
  sortOrder        Int            @default(0)
  visible          Boolean        @default(true)
  history          PriceHistory[]
  createdAt        DateTime       @default(now())
  updatedAt        DateTime       @updatedAt

  @@index([offerId, sortOrder])
}

model PriceHistory {
  id               String   @id @default(cuid())
  formulaId        String
  formula          Formula  @relation(fields: [formulaId], references: [id], onDelete: Cascade)
  launchPriceCents Int?
  fullPriceCents   Int?
  changedAt        DateTime @default(now())
  changedBy        String

  @@index([formulaId, changedAt])
}

model Booking {
  id           String          @id @default(cuid())
  kind         String                         // BookingKind
  formulaId    String?                        // sans relation : la formule peut disparaître
  offerName    String
  formulaLabel String
  priceCents   Int?
  priceTier    String                         // PriceTier
  day          String?                        // YYYY-MM-DD, kind = SLOT
  startMin     Int?
  durationMin  Int?
  startsAt     DateTime?
  endsAt       DateTime?
  firstName    String
  lastName     String
  email        String
  phone        String
  goal         String?         @db.Text
  message      String?         @db.Text
  status       String          @default("PENDING") // BookingStatus
  notes        String?         @db.Text
  buckets      BookingBucket[]
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  @@index([startsAt])
  @@index([status])
}

model BookingBucket {
  id        Int     @id @default(autoincrement())
  day       String                            // YYYY-MM-DD
  bucket    Int                               // minute de début, multiple de 15
  bookingId String
  booking   Booking @relation(fields: [bookingId], references: [id], onDelete: Cascade)

  @@unique([day, bucket])
}

model AvailabilityRule {
  id        String   @id @default(cuid())
  weekday   Int                               // 1 = lundi … 7 = dimanche
  startMin  Int
  endMin    Int
  active    Boolean  @default(true)
  createdAt DateTime @default(now())

  @@index([weekday])
}

model AvailabilityException {
  id        String   @id @default(cuid())
  day       String                            // YYYY-MM-DD
  allDayOff Boolean  @default(false)
  startMin  Int?
  endMin    Int?
  note      String   @default("")
  createdAt DateTime @default(now())

  @@index([day])
}

model Setting {
  key       String   @id
  value     String   @db.Text
  updatedAt DateTime @updatedAt
  updatedBy String
}

model MediaFile {
  id         String   @id @default(cuid())
  storedName String   @unique                 // <id>.<ext>
  mime       String
  size       Int
  width      Int
  height     Int
  alt        String   @default("")
  createdAt  DateTime @default(now())
  createdBy  String
}

model Testimonial {
  id        String   @id @default(cuid())
  name      String
  program   String   @default("")
  quote     String   @db.Text
  published Boolean  @default(false)
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model ContactMessage {
  id        String   @id @default(cuid())
  firstName String
  lastName  String   @default("")
  email     String
  phone     String   @default("")
  topic     String   @default("")
  message   String   @db.Text
  handled   Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([handled, createdAt])
}

model NewsletterSubscriber {
  id           String   @id @default(cuid())
  email        String   @unique
  token        String   @unique               // 32 octets aléatoires en hexadécimal
  unsubscribed Boolean  @default(false)
  subscribedAt DateTime @default(now())
}

// Mesure d'audience (specs/07 §7.1) : des compteurs par jour, sans
// identifiant de visiteuse ni adresse IP.
model AudienceDay {
  id       Int    @id @default(autoincrement())
  day      String @db.VarChar(10)              // YYYY-MM-DD, Europe/Zurich
  path     String @db.VarChar(120)             // chemin public
  source   String @db.VarChar(60)              // direct | google | instagram | domaine | "" (non attribuée)
  campaign String @default("") @db.VarChar(60) // utm_campaign
  device   String @db.VarChar(10)              // mobile | desktop
  views    Int    @default(0)
  visits   Int    @default(0)
  bookings Int    @default(0)
  contacts Int    @default(0)

  @@unique([day, path, source, campaign, device])
  @@index([day])
}

model RateLimit {
  id          Int      @id @default(autoincrement())
  key         String
  windowStart DateTime
  count       Int      @default(1)

  @@unique([key, windowStart])
}

model BlogPost {
  id          String    @id @default(cuid())
  slug        String    @unique
  title       String
  excerpt     String    @db.Text
  content     String    @db.Text
  coverUrl    String?
  category    String?
  readingMin  Int       @default(4)
  published   Boolean   @default(false)
  publishedAt DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@index([published, publishedAt])
}
```

Précisions :

- `Booking` ne porte pas de relation vers `Formula`. Il recopie le nom de
  l'offre, le libellé de la formule et le prix en vigueur, pour garder la
  trace du tarif acquis même si la formule change ou disparaît (`US-44`).
- `BookingBucket` rend impossible deux réservations qui se chevauchent : une
  réservation `SLOT` insère une ligne par quart d'heure occupé, dans la même
  transaction que le `Booking`. La contrainte `@@unique([day, bucket])` fait
  échouer la seconde. Annuler une réservation supprime ses lignes
  (`specs/04 §4`).
- `Testimonial.published` vaut `false` par défaut et la note en étoiles est
  supprimée. Aucun témoignage n'est créé par le script d'initialisation : les
  trois témoignages d'exemple du code actuel sont inventés et disparaissent.
- `imageId`, `entryFormulaId` et `featuredFormulaId` sont des identifiants
  sans contrainte de clé étrangère. Une référence orpheline se lit comme
  absente.

## 3. Valeurs fermées

Déclarées dans `src/lib/catalog/types.ts` avec zod, réutilisées partout.

| Type | Valeurs | Sens |
|---|---|---|
| `FamilyKind` | `FAMILY`, `CARTE` | `CARTE` : groupe « À la carte », affiché en liste simple |
| `FamilyAccent` | `dark`, `sage`, `rose` | couleur de la carte de famille (`specs/06 §3`) |
| `Place` | `GYM`, `OUTDOOR`, `ONLINE` | lieux d'une offre. Il n'existe pas de valeur pour le domicile |
| `BookingMode` | `SLOT`, `REQUEST`, `NONE` | créneau, demande, non réservable |
| `BookingKind` | `SLOT`, `REQUEST` | |
| `BookingStatus` | `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED`, `NO_SHOW` | |
| `PriceTier` | `LAUNCH`, `FULL`, `NONE` | tarif appliqué à la réservation |

## 4. Registre des réglages

### 4.1 Contrat

```ts
// src/lib/settings/registry.ts
export type SettingType =
  | "text" | "longtext" | "richtext" | "image" | "boolean" | "date" | "list" | "faq";

export interface SettingDef {
  key: string;          // ex. "brand.title"
  group: SettingGroup;  // onglet du back-office
  label: string;        // libellé affiché à Élodie
  type: SettingType;
  default: string;
  help?: string;
  maxLength?: number;
}

export type SettingGroup =
  | "Identité" | "Tarifs" | "Rubriques" | "Référencement"
  | "Accueil" | "Offres" | "À propos" | "Contact" | "Réservation" | "Pages légales";

export const REGISTRY: readonly SettingDef[];
export type Settings = Record<string, string>;
```

```ts
// src/lib/settings/store.ts
export const getSettings: () => Promise<Settings>;   // défauts du registre + lignes de Setting
export function setSettings(values: Record<string, string>, by: string, tx?: Prisma.TransactionClient): Promise<void>;
export function flag(s: Settings, key: string): boolean;          // "true" → true
export function lines(s: Settings, key: string): string[];        // type list
```

Règles :

1. `getSettings` renvoie une valeur pour chaque clé du registre. Une ligne de
   `Setting` remplace le défaut, y compris quand sa valeur est vide.
2. `setSettings` refuse une clé absente du registre (`UnknownSetting`) et une
   valeur qui ne respecte pas son type (`InvalidSettingValue`) : `boolean`
   vaut `true` ou `false`, `date` suit `YYYY-MM-DD`, `image` est vide ou un
   identifiant de `MediaFile` existant, `richtext` et `faq` sont du JSON
   conforme à leur schéma (`specs/05 §7`), `maxLength` est respecté.
3. `setSettings` écrit toutes les valeurs dans une seule transaction. Quand
   `tx` est fourni, il écrit dans cette transaction, ce qui permet
   d'enregistrer une date et des prix ensemble (`specs/05 §4`).
4. Supprimer une clé du registre n'efface rien en base. La ligne est ignorée.

### 4.2 Réglages transverses

Les textes propres à chaque page sont listés dans `specs/06 §8`, avec les
préfixes `home.`, `offers.`, `about.`, `contactPage.`, `booking.` et
`legal.`. Les réglages ci-dessous sont lus par plusieurs composants.

| Clé | Groupe | Type | Défaut |
|---|---|---|---|
| `brand.name` | Identité | text | `Élodie Duhayon` |
| `brand.title` | Identité | text (60) | `Coach sportive & Nutrition` |
| `brand.credential` | Identité | text (120) | `Infirmière diplômée · Fitness Trainer certifiée FITSPRO` |
| `brand.logo` | Identité | image | vide |
| `places.gym` | Identité | text | `En salle à Cugy` |
| `places.gymDetail` | Identité | text | `Anatis Fitness Club, Cugy` |
| `places.outdoor` | Identité | text | `En extérieur` |
| `places.outdoorDetail` | Identité | text | `Poliez-Pittet` |
| `places.online` | Identité | text | `En ligne` |
| `contact.email` | Identité | text | `contact@coachelo.ch` |
| `contact.phone` | Identité | text | vide |
| `contact.address` | Identité | text | `Cugy, Suisse` |
| `contact.instagram` | Identité | text | vide |
| `contact.hours` | Identité | text | `Lun-Ven 8h-19h · Sam 9h-13h` |
| `pricing.launchUntil` | Tarifs | date | `2027-04-30` |
| `feature.blog` | Rubriques | boolean | `false` |
| `feature.newsletter` | Rubriques | boolean | `false` |
| `feature.testimonials` | Rubriques | boolean | `true` |
| `seo.title` | Référencement | text (70) | `Élodie Duhayon · Coach sportive & Nutrition à Cugy` |
| `seo.description` | Référencement | longtext (160) | `Coaching sportif et nutrition en salle à Cugy, en extérieur et en ligne. Élodie Duhayon, infirmière diplômée et Fitness Trainer certifiée.` |
| `seo.googleVerification` | Référencement | text (200) | vide |
| `seo.bingVerification` | Référencement | text (200) | vide |

Un réglage de contact vide n'affiche rien : pas de numéro factice, pas de
lien `tel:` (`US-22`).

## 5. Schéma de développement

`scripts/make-dev-schema.mjs` :

1. Lit `prisma/schema.prisma`.
2. Remplace `provider = "mysql"` par `provider = "sqlite"`.
3. Supprime tout attribut `@db.<Type>`.
4. Ajoute en tête `// GÉNÉRÉ par scripts/make-dev-schema.mjs. Ne pas éditer.`
5. Écrit `prisma/schema.dev.prisma`.
6. Avec l'option `--check`, n'écrit rien et sort en code 1 si le fichier
   présent diffère du résultat attendu.

Tests : `tests/unit/make-dev-schema.test.ts` vérifie les étapes 2 à 4 sur un
schéma d'exemple et le code de sortie de `--check`.

## 6. Script d'initialisation

`prisma/seed.ts` ne fait que créer. Il ne contient ni `update`, ni `upsert`
avec un bloc `update` non vide, ni `deleteMany`.

Algorithme :

1. Charger `.env` s'il existe.
2. Si la table `User` est vide : exiger `SEED_ADMIN_EMAIL`,
   `SEED_ADMIN_NAME` et `SEED_ADMIN_PASSWORD`. Mot de passe de moins de
   12 caractères ou variable absente : arrêt en code 1 avec le message
   `SEED_ADMIN_PASSWORD manquant ou trop court (12 caractères au moins)`.
   Sinon créer le compte.
3. Si la table `OfferFamily` est vide : créer le catalogue décrit par
   `prisma/catalogue-2027.ts` (`specs/03 §7`), familles, offres et formules,
   dans une seule transaction.
4. Si la table `AvailabilityRule` est vide : créer une règle 8 h à 19 h du
   lundi au vendredi et 9 h à 13 h le samedi.
5. Afficher une ligne par table : `créé` ou `déjà présent, inchangé`.

Aucune ligne de `Setting`, de `Testimonial` ou de `BlogPost` n'est créée.

Tests : `tests/integration/seed.test.ts` lance le script deux fois sur une
base vide et vérifie que la seconde exécution ne change aucun `updatedAt`, y
compris après modification d'un prix entre les deux.

## 7. Ce qu'un implémenteur doit garder en tête

- Les centimes sont des entiers. Aucune division ni multiplication de prix
  en virgule flottante hors de `formatPrice`.
- `weekday` va de 1 (lundi) à 7 (dimanche), pas de 0 à 6.
- `Booking.day` et `AvailabilityException.day` sont des chaînes. Ne jamais
  les construire avec `toISOString()`.
- Une valeur de `Setting` vide est une valeur : elle ne retombe pas sur le
  défaut.
- Il n'existe pas de lieu « domicile ». Ne pas ajouter de valeur à `Place`.
- `adminNote` ne sort jamais dans une page publique ni dans une réponse
  d'API publique.
- Le script d'initialisation ne modifie rien d'existant. Tout nouveau
  contenu de départ suit la même règle.
