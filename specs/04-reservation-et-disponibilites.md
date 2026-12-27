# Réservation et disponibilités

Calcul des créneaux, création d'une réservation ou d'une demande, parcours
public et e-mails. Les modèles `Booking`, `BookingBucket`, `AvailabilityRule`
et `AvailabilityException` sont dans `specs/02 §2`. Le gestionnaire commun
`handle`, les classes `ApiError`, `requireAdminApi` et `rateLimit` sont dans
`specs/07 §2`, `§4` et `§5` : ce document les cite sans les redéfinir.

## 1. Objet et flux

Une visiteuse choisit une formule, puis suit l'un des deux parcours selon
`Formula.bookingMode` (US-14).

| Mode | Parcours | Résultat |
|---|---|---|
| `SLOT` | formule, date, créneau, coordonnées | `Booking` `kind=SLOT`, `status=PENDING`, créneau bloqué par des `BookingBucket` |
| `REQUEST` | formule, coordonnées | `Booking` `kind=REQUEST`, `status=PENDING`, sans date |
| `NONE` | aucun, la formule mène au contact (`specs/03 §3`, RA-04) | rien |

```mermaid
sequenceDiagram
  participant N as Navigateur
  participant A as API
  participant B as Base
  N->>A: GET /api/availability?day&formule
  A->>B: règles, exceptions, buckets du jour
  A-->>N: { slots }
  N->>A: POST /api/bookings
  A->>B: Booking + BookingBucket (une écriture atomique)
  A-->>N: 201 { id, summary }
  A->>A: e-mails (cliente, administratrices)
```

Garanties (US-32, US-33) :

- Le jour envoyé au serveur est la chaîne `YYYY-MM-DD` de la case cliquée.
  Aucune conversion de fuseau n'a lieu dans le navigateur.
- Le serveur recalcule la fin du créneau, le prix et le palier de tarif. Le
  client n'envoie ni heure de fin, ni durée, ni prix.
- Un créneau hors des disponibilités est refusé.
- Deux réservations qui se chevauchent ne peuvent pas coexister : la
  contrainte d'unicité de `BookingBucket` fait échouer la seconde.
- Il n'existe qu'un agenda. Toutes les formules `SLOT` se partagent les
  mêmes plages, quel que soit leur lieu.

## 2. `src/lib/time/zurich.ts`

Module sans dépendance et sans accès au système de fichiers, importable côté
serveur comme côté navigateur.

```ts
export const ZONE = "Europe/Zurich";
export type Day = string;                       // YYYY-MM-DD

export function isDay(value: string): value is Day;
export function todayInZurich(now?: Date): Day;
export function utcToZurich(date: Date): { day: Day; minutes: number };
export function zurichToUtc(day: Day, minutes: number): Date;
export function weekdayOf(day: Day): number;    // 1 = lundi … 7 = dimanche
export function addDays(day: Day, n: number): Day;
export function formatDay(day: Day, style: "long" | "short"): string;
export function formatMinutes(minutes: number): string;   // 570 → "09:30"
```

### 2.1 Algorithmes

`isDay` : la valeur suit `/^\d{4}-\d{2}-\d{2}$/` et
`new Date(Date.UTC(y, m - 1, d))` redonne les mêmes année, mois et jour.
`2027-02-30` est refusé.

`utcToZurich(date)` :

1. Formater `date` avec `new Intl.DateTimeFormat("en-CA", { timeZone: ZONE,
   year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit",
   minute: "2-digit", hourCycle: "h23" }).formatToParts(date)`.
2. Lire les parties `year`, `month`, `day`, `hour`, `minute`.
3. Renvoyer `{ day: "<year>-<month>-<day>", minutes: hour × 60 + minute }`.

`todayInZurich(now = new Date())` renvoie `utcToZurich(now).day`.

`zurichToUtc(day, minutes)` :

1. `day` refusé par `isDay`, ou `minutes` non entier hors de 0 à 1440 :
   `InvalidDay`.
2. `guess = Date.UTC(y, m - 1, d, 0, minutes)` : l'heure murale lue comme si
   elle était en UTC.
3. Définir `offset(t)` : `p = utcToZurich(new Date(t))`, puis
   `Date.UTC(année, mois, jour de p.day, 0, p.minutes) - t`. C'est le décalage
   de Zurich à l'instant `t`, en millisecondes.
4. `t1 = guess - offset(guess)`. `t2 = guess - offset(t1)`.
5. Renvoyer `new Date(t2)`.

Les deux passes de l'étape 4 donnent le bon instant de part et d'autre d'un
changement d'heure. Une heure qui n'existe pas (2 h 30 le 28 mars 2027) est
lue une heure plus tard. Une heure qui existe deux fois (2 h 30 le 31 octobre
2027) désigne la seconde, en heure d'hiver.

`weekdayOf(day)` : `new Date(Date.UTC(y, m - 1, d)).getUTCDay()`, avec 0
remplacé par 7. `addDays(day, n)` : ajouter `n × 86 400 000` à
`Date.UTC(y, m - 1, d)` et reformater avec `getUTCFullYear`, `getUTCMonth`,
`getUTCDate`. Aucune des deux ne dépend du fuseau de la machine.

`formatDay(day, style)` : `Intl.DateTimeFormat("fr-CH", { timeZone: "UTC",
day: "numeric", month: "long", year: "numeric" })` appliqué à
`Date.UTC(y, m - 1, d, 12)`, avec `weekday: "long"` en plus pour `"long"`.
`formatMinutes` : heures et minutes sur deux chiffres, séparées par `:`.

### 2.2 Valeurs attendues

En 2027, l'heure d'été commence le dimanche 28 mars à 2 h (1 h UTC) et finit
le dimanche 31 octobre à 3 h (1 h UTC).

| Appel | Résultat |
|---|---|
| `zurichToUtc("2027-03-27", 600)` | `2027-03-27T09:00:00.000Z` |
| `zurichToUtc("2027-03-28", 60)` | `2027-03-28T00:00:00.000Z` |
| `zurichToUtc("2027-03-28", 150)` (heure inexistante) | `2027-03-28T01:30:00.000Z` |
| `zurichToUtc("2027-03-28", 180)` | `2027-03-28T01:00:00.000Z` |
| `zurichToUtc("2027-03-28", 600)` | `2027-03-28T08:00:00.000Z` |
| `zurichToUtc("2027-10-30", 600)` | `2027-10-30T08:00:00.000Z` |
| `zurichToUtc("2027-10-31", 90)` | `2027-10-30T23:30:00.000Z` |
| `zurichToUtc("2027-10-31", 150)` (heure double) | `2027-10-31T01:30:00.000Z` |
| `zurichToUtc("2027-10-31", 600)` | `2027-10-31T09:00:00.000Z` |
| `utcToZurich(new Date("2026-12-27T23:00:00Z"))` | `{ day: "2026-12-28", minutes: 0 }` |
| `todayInZurich(new Date("2027-03-27T23:30:00Z"))` | `"2027-03-28"` |
| `todayInZurich(new Date("2027-06-30T22:30:00Z"))` | `"2027-07-01"` |
| `weekdayOf("2026-12-28")`, `weekdayOf("2027-01-01")`, `weekdayOf("2027-03-28")` | `1`, `5`, `7` |
| `addDays("2027-02-28", 1)`, `addDays("2027-01-01", -1)` | `"2027-03-01"`, `"2026-12-31"` |
| `formatDay("2027-04-30", "short")`, `formatMinutes(570)` | `"30 avril 2027"`, `"09:30"` |

La ligne du 27 décembre 2026 est le cas du bug d'origine : minuit à Zurich le
28 est encore le 27 en UTC.

## 3. Contrats des routes publiques

Les schémas vivent dans `src/lib/booking/schema.ts`, importé par les routes
et par le parcours client.

### 3.1 `GET /api/availability`

```ts
export const availabilityQuery = z.strictObject({
  day: z.string().refine(isDay),
  formule: z.string().min(1).max(40),
});
// 200
export interface AvailabilityResponse {
  slots: { startMin: number; label: string }[];   // label = formatMinutes(startMin)
}
```

| Cas | Réponse |
|---|---|
| nominal | 200, créneaux triés par `startMin` |
| jour passé, au-delà de l'horizon ou fermé | 200, `{ "slots": [] }` |
| paramètre absent ou mal formé | 400 `InvalidInput` |
| formule inconnue ou masquée | 404 `FormulaNotFound` |
| formule dont le mode n'est pas `SLOT` | 422 `FormulaNotBookable` |
| plus de 300 appels par heure depuis une adresse IP | 429 (`specs/07 §4`) |

La réponse porte l'en-tête `Cache-Control: no-store`.

### 3.2 `POST /api/bookings`

```ts
const person = {
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(190),
  phone: z.string().trim().min(6).max(30),
  goal: z.string().trim().max(500).optional(),
  message: z.string().trim().max(2000).optional(),
  consent: z.literal(true),
  website: z.string().max(200).optional(),        // pot de miel, vide chez une humaine
};

export const bookingInput = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("SLOT"),
    formulaId: z.string().min(1).max(40),
    day: z.string().refine(isDay),
    startMin: z.number().int().min(0).max(1425).multipleOf(15),
    ...person,
  }),
  z.strictObject({
    kind: z.literal("REQUEST"),
    formulaId: z.string().min(1).max(40),
    ...person,
  }),
]);

// 201
export interface BookingResponse {
  id: string;
  kind: BookingKind;
  status: "PENDING";
  summary: {
    offerName: string;
    formulaLabel: string;
    day: string | null;
    startMin: number | null;
    durationMin: number | null;
    priceText: string;          // currentPrice(...).text, unité comprise
  };
}
```

Les objets sont stricts : une clé inconnue (`endsAt`, `priceCents`,
`durationMin`) donne 400 `InvalidInput`.

Algorithme de la route :

1. `rateLimit("booking:" + ip, 5, 3600)`. Dépassement : 429.
2. Valider le corps avec `bookingInput`. Échec : 400 `InvalidInput`, avec le
   détail par champ prévu par `specs/07 §5`.
3. `website` non vide : répondre 201 avec un `id` vide et un `summary`
   vide, sans rien créer ni envoyer. Un robot ne voit pas de différence.
4. `booking = await createBooking(input, { now: new Date() })` (section 4.5).
5. Envoyer les e-mails (section 6). Un échec d'envoi ne change pas la
   réponse.
6. Répondre 201 avec `BookingResponse`.

## 4. Algorithmes

### 4.1 Constantes

```ts
// src/lib/booking/slots.ts
export const SLOT_STEP_MIN = 15;     // pas de la grille et taille d'un bucket
export const MIN_NOTICE_MIN = 720;   // délai minimal avant un créneau : 12 heures
export const HORIZON_DAYS = 90;      // dernier jour réservable : aujourd'hui + 90
```

### 4.2 Plages d'un jour

Une règle est valide si `weekday` va de 1 à 7 et si
`0 <= startMin < endMin <= 1440`, les deux multiples de 15. Plusieurs règles
actives peuvent porter le même jour de semaine, par exemple 8 h à 12 h et
14 h à 18 h. Une exception est soit une fermeture (`allDayOff = true`,
minutes nulles), soit une plage particulière (`startMin < endMin`).

`getDayRanges(day)` renvoie une liste de plages `{ startMin, endMin }` :

1. Lire les `AvailabilityException` dont `day` vaut le jour demandé.
2. L'une d'elles a `allDayOff = true` : renvoyer `[]`.
3. Au moins une exception porte une plage : les plages du jour sont celles
   des exceptions. Les règles hebdomadaires sont ignorées pour ce jour.
4. Sinon les plages sont celles des `AvailabilityRule` actives dont
   `weekday` vaut `weekdayOf(day)`. Toutes, pas seulement la première.
5. Trier par `startMin`, puis fusionner les plages qui se touchent ou se
   chevauchent.

`getClosedDays(from, to): Promise<Day[]>` renvoie les jours de l'intervalle
dont `getDayRanges` est vide. Il lit les règles et les exceptions de
l'intervalle en deux requêtes, puis parcourt les jours en mémoire.

### 4.3 Créneaux d'un jour

`getAvailableSlots(day, durationMin, now = new Date())` :

1. `today = todayInZurich(now)`. `day < today` ou
   `day > addDays(today, HORIZON_DAYS)` : renvoyer `[]`.
2. `ranges = await getDayRanges(day)`. Vide : renvoyer `[]`.
3. `taken` : ensemble des `bucket` des `BookingBucket` du jour.
4. `need = Math.ceil(durationMin / SLOT_STEP_MIN)`.
5. `earliest = now + MIN_NOTICE_MIN` minutes.
6. Pour chaque plage, pour `start` allant du premier multiple de 15 supérieur
   ou égal à `range.startMin`, par pas de 15, tant que
   `start + durationMin <= range.endMin` :
   1. l'un des buckets `start`, `start + 15`, …, `start + 15 × (need - 1)`
      est dans `taken` : passer au suivant.
   2. `zurichToUtc(day, start) < earliest` : passer au suivant.
   3. ajouter `{ startMin: start, label: formatMinutes(start) }`.
7. Renvoyer la liste triée par `startMin`.

Une formule de 20 minutes occupe deux buckets, soit 30 minutes d'agenda. Une
formule de 75 minutes en occupe cinq.

### 4.4 Limites de fréquence

| Clé | Maximum | Fenêtre |
|---|---|---|
| `availability:<ip>` | 300 | 3 600 s |
| `booking:<ip>` | 5 | 3 600 s |

La détermination de l'adresse IP est celle de `specs/07 §4`.

### 4.5 Création

```ts
// src/lib/booking/create.ts
export function createBooking(input: BookingInput, opts?: { now?: Date }): Promise<Booking>;
export function updateBooking(
  id: string,
  patch: { status?: BookingStatus; notes?: string | null },
): Promise<{ booking: Booking; becameConfirmed: boolean }>;
```

`createBooking` :

1. `b = await getFormulaForBooking(input.formulaId)` (`specs/03 §2`). `null` :
   `FormulaNotFound`.
2. `b.formula.bookingMode` vaut `NONE` : `FormulaNotBookable`. Il diffère de
   `input.kind` : `BookingKindMismatch`.
3. `price = currentPrice(b.formula, await getPricingContext(now))`
   (`specs/03 §4`). `priceCents = price.totalCents`, `priceTier = price.tier`.
4. Champs communs : `formulaId`, `offerName = b.offer.name`,
   `formulaLabel = b.formula.label`, `priceCents`, `priceTier`, coordonnées,
   `goal` et `message` (chaîne vide ramenée à `null`), `status = "PENDING"`.
5. `kind = REQUEST` : créer le `Booking` avec `day`, `startMin`,
   `durationMin`, `startsAt` et `endsAt` nuls. Fin.
6. `kind = SLOT` : `durationMin = b.formula.durationMin`. Nul :
   `FormulaNotBookable`.
7. `slots = await getAvailableSlots(input.day, durationMin, now)`. Aucun
   créneau dont `startMin` vaut `input.startMin` : `SlotUnavailable`.
8. `startsAt = zurichToUtc(input.day, input.startMin)`.
   `endsAt = startsAt + durationMin` minutes.
9. Créer le `Booking` et ses buckets en une seule écriture imbriquée :
   `prisma.booking.create({ data: { …, buckets: { create: [...] } } })`, avec
   une ligne `{ day, bucket }` par bucket de l'étape 4.3.6.1. Prisma exécute
   une écriture imbriquée dans une transaction.
10. L'écriture échoue avec le code Prisma `P2002` sur `BookingBucket` : rien
    n'est créé, lever `SlotTaken`.

`updateBooking`, appelé par `PATCH /api/admin/bookings/[id]` (`specs/07 §3`) :

1. Réservation absente : `BookingNotFound`.
2. Le statut passe à `CANCELLED` : supprimer les `BookingBucket` de la
   réservation dans la même transaction. Le créneau redevient réservable.
3. Le statut quitte `CANCELLED` pour une réservation `SLOT` : recréer ses
   buckets à partir de `day`, `startMin` et `durationMin`. Collision
   `P2002` : `SlotTaken`, le statut ne change pas.
4. Tout autre changement de statut laisse les buckets en place.
5. `becameConfirmed` vaut `true` quand le statut passe à `CONFIRMED` depuis
   un autre statut. La route envoie alors l'e-mail de confirmation.

Supprimer un `Booking` supprime ses buckets par cascade.

## 5. Parcours `BookingFlow`

Fichiers de `src/components/booking` : `BookingFlow.tsx` (composant client),
`StepFormula.tsx`, `StepDay.tsx`, `StepSlot.tsx`, `StepDetails.tsx`,
`Summary.tsx`, `Confirmation.tsx`, `calendar.ts` (fonctions pures).

```ts
export interface BookingFlowProps {
  families: FamilyView[];              // vue publique, formules NONE retirées
  preselectedFormulaId: string | null; // paramètre ?formule=
  calendar: { today: Day; lastDay: Day; closedDays: Day[] };
  pricing: PricingContext;
  contactEmail: string;                // réglage contact.email
}
```

La page `reservation/page.tsx` construit ces props côté serveur :
`getCatalog()`, `lastDay = addDays(today, HORIZON_DAYS)`,
`closedDays = await getClosedDays(today, lastDay)`.

| Étape | `SLOT` | `REQUEST` | Contenu |
|---|---|---|---|
| Formule | 1 | 1 | onglets par famille, formules groupées par offre, avec libellé, détail, prix (`PriceTag`) et la mention « Sur rendez-vous » ou « Sur demande » |
| Date | 2 | absente | calendrier mensuel, lundi en première colonne |
| Créneau | 3 | absente | boutons d'heure, groupe de boutons radio |
| Coordonnées | 4 | 2 | prénom, nom, e-mail, téléphone, objectif, message, consentement |

Règles :

1. `preselectedFormulaId` désigne une formule présente dans `families` : elle
   est sélectionnée et le parcours s'ouvre à l'étape suivante, avec un lien
   « Modifier ». Sinon, si le paramètre était présent, l'étape Formule affiche
   « Cette formule n'est plus disponible. Choisis-en une autre. »
2. `Summary` est visible à toutes les étapes, à droite sur grand écran et
   au-dessus du bouton d'envoi sur mobile. Il affiche la formule (offre et
   libellé), la date (`formatDay(day, "long")`), l'heure, la durée et le prix
   (`currentPrice`, prix barré compris). Une ligne non encore choisie affiche
   un tiret court « - ». Le bouton d'envoi reste désactivé tant que le
   récapitulatif n'est pas complet (US-14).
3. Le calendrier est construit par `monthGrid(year, month)` de `calendar.ts`,
   à partir de `calendar.today`, avec `addDays` et `weekdayOf`. Le composant
   n'appelle ni `new Date()` sans argument, ni `toISOString()`, ni une
   méthode `Date` en heure locale.
4. Un jour est désactivé s'il précède `today`, dépasse `lastDay` ou figure
   dans `closedDays`. La navigation s'arrête au mois de `today` et au mois de
   `lastDay`.
5. Le clic sur un jour appelle
   `/api/availability?day=<data-day de la case>&formule=<id>` depuis le
   gestionnaire d'événement, pas depuis un effet (`specs/00 §4.2`,
   règle `react-hooks/set-state-in-effect`).
6. Les champs de l'étape Coordonnées portent `required`, un `type` adapté
   (`email`, `tel`) et `autocomplete` (`given-name`, `family-name`, `email`,
   `tel`). Le champ `website` est masqué visuellement, hors tabulation
   (`tabIndex={-1}`), `aria-hidden` et `autocomplete="off"`.
7. Après un 201, `Confirmation` remplace le parcours et reçoit le focus sur
   son titre.
8. Sans JavaScript, une balise `<noscript>` renvoie vers `/contact`.

Accessibilité du calendrier : une table `role="grid"` avec le mois en
`<caption>` et les jours de semaine en en-têtes de colonne. Chaque jour est un
bouton d'étiquette complète (« mercredi 28 avril 2027 »), avec `aria-pressed`
pour le jour choisi et `disabled` pour un jour fermé. Les flèches déplacent le
focus d'un jour ou d'une semaine, `PageUp` et `PageDown` changent de mois. Les
boutons de mois portent « Mois précédent » et « Mois suivant ». Une zone
`aria-live="polite"` annonce le nombre de créneaux du jour choisi.

Messages :

| Situation | Message | Effet |
|---|---|---|
| jour sans créneau | Aucun créneau ce jour-là. Choisis une autre date. | reste à l'étape Date |
| `SlotTaken` | Ce créneau vient d'être pris. Choisis-en un autre. | retour à l'étape Créneau, créneaux rechargés |
| `SlotUnavailable` | Ce créneau n'est plus proposé. Choisis-en un autre. | idem |
| `FormulaNotFound` | Cette formule n'est plus disponible. Choisis-en une autre. | retour à l'étape Formule |
| `InvalidInput` | message sous chaque champ fautif | reste à l'étape Coordonnées |
| 429 | Trop de demandes depuis cette connexion. Réessaie dans une heure. | bouton réactivé |
| réseau ou 500 | L'envoi n'a pas abouti. Réessaie, ou écris à `contactEmail`. | bouton réactivé |
| succès `SLOT` | Ta demande est envoyée. Élodie confirme ton rendez-vous par e-mail. | écran de confirmation |
| succès `REQUEST` | Ta demande est envoyée. Élodie te répond par e-mail pour convenir de la suite. | écran de confirmation |

## 6. E-mails

```ts
// src/lib/mail/index.ts
export interface MailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}
export interface MailTransport {
  name: "smtp" | "fake";
  send(message: MailMessage): Promise<void>;
}
export function getTransport(): MailTransport;                 // selon MAIL_TRANSPORT (specs/01 §3.4)
export function setTransportForTests(t: MailTransport | null): void;
export function sendMail(message: MailMessage): Promise<boolean>;
```

- `sendMail` ne lève jamais. En cas d'échec elle journalise par
  `console.error` et renvoie `false`.
- `mail/smtp.ts` crée le transporteur `nodemailer` au premier envoi, pas à
  l'import du module. `SMTP_HOST` absent : `MailNotConfigured`, capturée par
  `sendMail`. L'expéditeur est `SMTP_FROM`.
- `mail/fake.ts` écrit `<OUTBOX_DIR>/<horodatage ISO compact>-<8 caractères
  hexadécimaux>.json`, contenu `{ to, subject, html, text, replyTo, sentAt }`,
  après `mkdir` récursif.

Modèles de `mail/templates.ts`. Chaque fonction renvoie
`{ subject, html, text }` et reçoit la marque
`{ name, title, address, siteUrl }`, lue dans les réglages `brand.name`,
`brand.title`, `contact.address` et dans `SITE_URL`.

| Fonction | Déclencheur | Destinataire | Objet | `replyTo` |
|---|---|---|---|---|
| `bookingReceived` | `POST /api/bookings` réussi | la cliente | « Ta demande de rendez-vous est bien reçue » (`SLOT`), « Ta demande est bien reçue » (`REQUEST`) | aucun |
| `bookingNotifyAdmin` | idem | `ADMIN_EMAILS` | « Nouvelle demande : prénom nom » | e-mail de la cliente |
| `bookingConfirmed` | `updateBooking` avec `becameConfirmed` | la cliente | « Ton rendez-vous est confirmé » (`SLOT`), « Ta demande est confirmée » (`REQUEST`) | aucun |
| `contactNotifyAdmin` | `POST /api/contact` réussi (`specs/07 §3`) | `ADMIN_EMAILS` | « Nouveau message : prénom » | e-mail de l'expéditrice |

Contenu des messages de réservation : offre et formule, date et heure à
Zurich pour un créneau (`formatDay(day, "long")`, `formatMinutes(startMin)`,
durée), prix (`formatPrice(priceCents)` ou le texte de prix quand
`priceCents` est nul), coordonnées, objectif et message. Le message aux
administratrices porte un lien vers `<SITE_URL>/admin/reservations`.

Règles (US-34, US-01) :

1. Toute valeur interpolée dans `html` passe par `escapeHtml` de
   `src/lib/security/escape.ts` (`specs/07 §4`), y compris le prénom, les
   coordonnées et les libellés venus du catalogue. Les sauts de ligne d'un
   texte libre deviennent `<br>` après l'échappement.
2. `text` est construit à partir des mêmes données, sans balise. Il n'est pas
   obtenu en retirant les balises de `html`.
3. Dans un objet de message, les retours à la ligne sont remplacés par une
   espace et le texte est coupé à 150 caractères.
4. L'en-tête et le pied des messages affichent `brand.name` et `brand.title`.
   Aucun intitulé n'est écrit en dur. Les objets ne contiennent pas d'emoji.
5. Les envois ont lieu après l'écriture en base, l'un après l'autre : la
   cliente, puis les administratrices. Un envoi qui échoue n'annule pas la
   réservation et ne change pas la réponse HTTP.

## 7. Erreurs

Le format de la réponse d'erreur et le champ `code` suivent `specs/07 §5`.
`InvalidInput`, `TooManyRequests` et `Unauthorized` y sont définies.

| Classe | Composant | Code HTTP | Message type |
|---|---|---|---|
| `InvalidDay` | `time/zurich.ts` | 500 (erreur interne, l'entrée publique est déjà validée par zod) | `Jour invalide : <valeur>` |
| `FormulaNotFound` | `booking/create.ts`, `api/availability` | 404 | `Cette formule n'existe plus.` |
| `FormulaNotBookable` | `booking/create.ts`, `api/availability` | 422 | `Cette formule ne se réserve pas sur un créneau.` |
| `BookingKindMismatch` | `booking/create.ts` | 422 | `Cette formule se réserve <sur un créneau / sur demande>.` |
| `SlotUnavailable` | `booking/create.ts` | 409 | `Ce créneau n'est plus proposé.` |
| `SlotTaken` | `booking/create.ts` | 409 | `Ce créneau vient d'être pris.` |
| `BookingNotFound` | `booking/create.ts` | 404 | `Réservation introuvable.` |
| `MailNotConfigured` | `mail/smtp.ts` | aucun, journalisée | `SMTP non configuré : SMTP_HOST manquant` |

## 8. Tests

La base de test est ouverte avec `connection_limit=1` dans son URL, pour que
deux écritures simultanées se suivent au lieu de se bloquer (à prévoir dans
`scripts/run-tests.mjs`, `specs/08 §1`). Les instants sont injectés par le
paramètre `now`, jamais lus sur l'horloge.

| Fichier | Cas |
|---|---|
| `tests/unit/zurich.test.ts` | toute la table de la section 2.2. `isDay("2027-02-30")` est faux. Les mêmes résultats sont obtenus après `process.env.TZ = "America/Los_Angeles"` puis `"Pacific/Auckland"` |
| `tests/unit/calendar.test.ts` | `monthGrid(2026, 12)` place `2026-12-28` en première colonne (lundi) et contient 31 jours. Sous les trois valeurs de `TZ` ci-dessus, la case du 28 porte toujours `data-day = "2026-12-28"` : le jour cliqué est le jour demandé |
| `tests/integration/slots.test.ts` | deux plages le même jour (8 h à 12 h, 14 h à 18 h), formule de 60 min : 13 créneaux le matin, 13 l'après-midi, aucun entre 11 h 15 et 13 h 45. Une réservation de 9 h à 10 h laisse le matin à 6 créneaux : 8 h, puis 10 h à 11 h. Exception `allDayOff` : aucun créneau. Exception avec plage : elle remplace les règles. `now` le lundi 11 janvier 2027 à 8 h : aucun créneau ce jour-là, premier créneau du 12 à 8 h. Jour à 91 jours : aucun créneau. Formule de 20 min : deux buckets occupés |
| `tests/integration/bookings-api.test.ts` | `SLOT` nominal sur `bilan-75` le `2027-01-12` à 8 h : 201, `Booking.day = "2027-01-12"`, `startsAt = 2027-01-12T07:00:00.000Z`, `endsAt` 75 min plus tard, `priceCents = 12000`, `priceTier = "LAUNCH"`, 5 buckets. `REQUEST` nominal : aucun bucket, `day` nul. Corps avec `endsAt` : 400. `kind` qui ne correspond pas au mode : 422. Formule masquée : 404. `startMin` hors des créneaux proposés : 409 `SlotUnavailable`. `website` rempli : 201, aucune ligne créée, aucun e-mail. Sixième appel dans l'heure : 429 |
| `tests/integration/booking-concurrency.test.ts` | deux `createBooking` lancés par `Promise.allSettled` sur le même créneau : une réussite, un rejet `SlotTaken`, une seule ligne `Booking`. Même résultat pour deux créneaux qui se chevauchent sans commencer à la même heure (9 h pour 60 min et 9 h 30 pour 45 min) |
| `tests/integration/booking-status.test.ts` | annuler libère les buckets et le créneau redevient réservable. Réactiver une réservation annulée dont le créneau a été repris : `SlotTaken`, statut inchangé. Passer à `CONFIRMED` : `becameConfirmed` vrai une fois, faux au second appel |
| `tests/unit/mail-templates.test.ts` | un prénom `<script>alert(1)</script>` apparaît échappé dans `html` et tel quel dans `text`. `html` contient la valeur de `brand.title` et jamais « Personal Trainer ». `text` ne contient aucun chevron de balise. Un objet reste sur une seule ligne |
| `tests/integration/booking-mail.test.ts` | transport `fake` : deux fichiers dans `OUTBOX_DIR` après une réservation, le second avec `replyTo`. Transport qui lève une exception, posé par `setTransportForTests` : la route répond 201 et la réservation existe |

## 9. Ce qu'un implémenteur doit garder en tête

- Un jour est une chaîne. Le seul passage vers un instant est `zurichToUtc`,
  le seul passage inverse est `utcToZurich`.
- Le navigateur ne calcule aucune date avec son fuseau. Le serveur lui donne
  `today` et il n'utilise que les fonctions pures de `zurich.ts` et de
  `calendar.ts`.
- `weekdayOf` renvoie 1 pour lundi et 7 pour dimanche, comme
  `AvailabilityRule.weekday`.
- Toutes les règles actives d'un jour comptent. Le code actuel ne lisait que
  la première.
- La fin du créneau, la durée, le prix et le palier viennent de la formule
  lue en base au moment de la création, jamais de la requête.
- L'anti-doublon est la contrainte d'unicité de `BookingBucket`. La
  vérification par `getAvailableSlots` ne suffit pas : deux requêtes peuvent
  la passer en même temps.
- Les buckets suivent le statut : supprimés à l'annulation, recréés à la
  réactivation.
- `sendMail` ne lève pas. Ne pas l'entourer d'une transaction ni conditionner
  la réponse à son résultat.
- Toute valeur qui entre dans un `html` de message passe par `escapeHtml`,
  sans exception pour les données du catalogue.
- Les chargements de créneaux partent d'un gestionnaire d'événement. Un
  `setState` dans un effet fait échouer le lint.
