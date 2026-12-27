# Tests et recette

Organisation des tests, fixtures partagées, scénarios d'intégration et
parcours de recette. Les cas propres à chaque composant sont listés dans la
section « Tests » de son document.

## 1. Principes

- La suite complète se lance sans réseau, sans MySQL et sans serveur :
  base SQLite jetable, e-mails par l'adaptateur `fake`, fichiers dans des
  dossiers temporaires.
- Le lanceur est `node:test`, exécuté par `tsx` 4.23.16 (`specs/00 §4.5`).
  Aucune bibliothèque de test n'est installée.
- Un gestionnaire de route se teste en important son module et en l'appelant
  avec un `NextRequest`. Aucun test n'ouvre de port.
- Les composants React ne sont pas testés unitairement. La logique vit dans
  `src/lib` et dans des modules purs (`src/components/motion/math.ts`), qui
  le sont. L'interface se vérifie par `scripts/smoke.sh` et par la recette.
- Chaque défaut corrigé reçoit un test nommé d'après le symptôme, par exemple
  `le jour cliqué est le jour demandé`.

`scripts/run-tests.mjs`, appelé par `npm test` :

1. Fixe l'environnement : `NODE_ENV=test`, `DATABASE_URL=file:./test.db?connection_limit=1`,
   `MAIL_TRANSPORT=fake`, `SESSION_SECRET` de 40 caractères,
   `SITE_URL=http://localhost:3000`, `UPLOAD_DIR` et `OUTBOX_DIR` dans un
   dossier créé par `fs.mkdtempSync`.
2. Lance `node scripts/make-dev-schema.mjs`.
3. Supprime `prisma/test.db` s'il existe, puis lance
   `prisma db push --schema prisma/schema.dev.prisma --skip-generate`.
   Si le client Prisma n'est pas généré, lance d'abord
   `prisma generate --schema prisma/schema.dev.prisma`.
4. Liste récursivement `tests/**/*.test.ts`, triés par chemin. Un argument
   de ligne de commande restreint la liste aux chemins qui le contiennent
   (`npm test -- pricing`).
5. Lance `node --import tsx --test --test-concurrency=1 <fichiers>` et sort
   avec son code de retour.
6. Supprime le dossier temporaire.

Les tests partagent une base et s'exécutent l'un après l'autre. Chaque
fichier appelle `resetDb()` dans son `beforeEach`.

## 2. Arborescence

```text
tests/
  helpers/
    db.ts            resetDb(), prisma de test
    http.ts          jsonRequest(), adminRequest(), readJson()
    seed.ts          makeCatalog(), makeAdmin(), makeRule()
    outbox.ts        readOutbox(), clearOutbox()
  unit/
    make-dev-schema.test.ts     specs/02 §5
    settings.test.ts            specs/02 §4
    pricing.test.ts             specs/03 §4
    zurich.test.ts              specs/04 §2
    slots.test.ts               specs/04 §4
    richtext.test.ts            specs/05 §7
    media-sniff.test.ts         specs/05 §8
    escape.test.ts              specs/07 §4
    motion-math.test.ts         specs/06 §4
  integration/
    seed.test.ts                specs/02 §6
    catalog-queries.test.ts     specs/03 §2
    bookings.test.ts            specs/04 §3 et §4
    contact-newsletter.test.ts  specs/07 §3 et §7
    auth.test.ts                specs/07 §2
    admin-guard.test.ts         specs/07 §2, section 4 ci-dessous
    rate-limit.test.ts          specs/07 §4
    admin-catalog.test.ts       specs/05 §3
    admin-prices.test.ts        specs/05 §4
    admin-settings.test.ts      specs/05 §6
    admin-media.test.ts         specs/05 §8
    admin-activity.test.ts      specs/05 §5
    public-content.test.ts      section 4 ci-dessous
```

## 3. Fixtures clés

```ts
// tests/helpers/db.ts
export async function resetDb(): Promise<void>;   // vide toutes les tables, dans l'ordre des dépendances

// tests/helpers/seed.ts
export async function makeAdmin(over?: Partial<{ email: string; password: string }>): Promise<User>;
export async function makeCatalog(): Promise<{ family: OfferFamily; offer: Offer; slot: Formula; request: Formula }>;
//   une famille, une offre, une formule SLOT de 60 min à 12000 / 15000 centimes,
//   une formule REQUEST à 120000 / 120000 centimes
export async function makeRule(weekday: number, startMin: number, endMin: number): Promise<AvailabilityRule>;

// tests/helpers/http.ts
export function jsonRequest(method: string, path: string, body?: unknown, headers?: Record<string, string>): NextRequest;
export async function adminRequest(method: string, path: string, body?: unknown): Promise<NextRequest>;
//   pose le cookie de session d'un compte créé par makeAdmin() et l'en-tête Origin = SITE_URL
```

Les tests qui dépendent de la date fixent le jour courant par le paramètre
`today` des fonctions de `src/lib` (`currentPrice(formula, launchUntil,
today)`, `getAvailableSlots(…, now)`). Aucune fonction de `src/lib` n'appelle
`new Date()` sans offrir ce paramètre.

## 4. Scénarios d'intégration

| Scénario | Étapes | Résultat attendu |
|---|---|---|
| Garde du back-office | lister les fichiers `route.ts` sous `src/app/api/admin`, appeler chaque méthode exportée sans cookie | 401 et code `Unauthorized` pour toutes, aucune exception |
| Origine étrangère | `adminRequest` avec `Origin: https://exemple.invalid` sur une méthode d'écriture | 403 `ForbiddenOrigin`, base inchangée |
| Réservation sur créneau | `makeCatalog`, règle le lundi 8 h à 12 h, `GET /api/availability` puis `POST /api/bookings` sur le premier créneau | 201, un `Booking` `SLOT`, quatre `BookingBucket`, deux fichiers dans la boîte d'envoi |
| Créneau pris | deux `POST /api/bookings` identiques lancés ensemble | un 201 et un 409 `SlotTaken`, un seul `Booking` |
| Jour demandé | réservation du `2027-01-18` à 540 minutes | `Booking.day` vaut `2027-01-18` et `startsAt` vaut `2027-01-18T08:00:00Z` |
| Tarif acquis | réservation avant puis après `pricing.launchUntil` | `priceTier` `LAUNCH` puis `FULL`, `priceCents` correspondants |
| Prix en lot | `PUT /api/admin/prices` avec deux lignes dont une invalide | 400, aucune ligne modifiée, aucun `PriceHistory` |
| Contenu masqué | formule `visible=false`, témoignage non publié, `feature.blog` faux | absents de `getCatalog()`, de la page d'accueil rendue et de toute réponse publique |
| Injection dans un e-mail | réservation avec `firstName` valant `<b>x</b>` | le HTML du message contient `&lt;b&gt;x&lt;/b&gt;` |
| Script d'initialisation | `seed` deux fois, un prix modifié entre les deux | prix modifié conservé, aucun `updatedAt` changé |

`tests/integration/public-content.test.ts` rend la page d'accueil et la page
Offres en chaîne (appel de la fonction de page, puis `renderToString`) et
vérifie l'absence des chaînes `Personal Trainer`, `domicile`, `unsplash` et
`+41 00 000`.

## 5. Contrôles statiques

Lancés par `npm run check` :

| Contrôle | Commande |
|---|---|
| Typage | `tsc --noEmit --incremental false` |
| Lint | `eslint .` |
| Tests | `node scripts/run-tests.mjs` |

Contrôles de fin de parcours (tâche `T7.3`) :

| Contrôle | Commande | Attendu |
|---|---|---|
| Failles | `npm audit --omit=dev --audit-level=high` | code de sortie 0 |
| Build | `npm run build:local` | succès |
| Mots retirés | `grep -rniE "personal trainer\|domicile\|unsplash\|background-attachment" src prisma` | aucune ligne |
| HTML brut | `grep -rn "dangerouslySetInnerHTML" src` | uniquement sous `src/app/(public)/blog` |
| Middleware | `ls src/middleware.ts src/proxy.ts proxy.ts middleware.ts` | aucun fichier |

## 6. Fumée HTTP

`scripts/smoke.sh [base]` (défaut `http://localhost:3100`) suppose un serveur
lancé sur une base initialisée. Il affiche une ligne `ok` ou `ÉCHEC` par
contrôle et sort en code 1 au premier échec.

| Requête | Attendu |
|---|---|
| `GET /` | 200, contient `Coach sportive`, ne contient ni `Personal Trainer` ni `domicile` |
| `GET /offres`, `/offres/sport`, `/offres/nutrition`, `/offres/hybride` | 200 |
| `GET /offres/a-la-carte`, `/offres/inconnu`, `/blog` | 404 |
| `GET /services`, `/tarifs` | 308 vers `/offres` |
| `GET /reservation`, `/contact`, `/a-propos`, `/cgv` | 200 |
| `GET /admin`, `/admin/tarifs`, `/admin/reservations` | 307 vers `/admin/login` |
| `GET /admin/reservations` avec `x-middleware-subrequest: middleware:middleware:middleware:middleware:middleware` | 307 vers `/admin/login` |
| `GET /api/admin/settings` | 401 |
| `GET /api/availability?day=<lundi suivant>&formule=<id d'une formule SLOT>` | 200, JSON avec `slots` |
| `GET /media/inconnu` | 404 |

## 7. Recette

Parcours manuels de fin de projet, sur le serveur local.

| Parcours | Critère d'acceptation |
|---|---|
| Changer un prix | Dans Tarifs, modifier le tarif de lancement du bilan nutritionnel, enregistrer. La page `/offres/nutrition` affiche le nouveau prix au rechargement, et l'historique propose l'ancien. |
| Fin du lancement | Mettre `pricing.launchUntil` à hier. Les prix barrés disparaissent et les tarifs pleins s'affichent. |
| Réserver un bilan | Depuis `/offres/nutrition`, réserver un créneau. Le jour du récapitulatif est le jour cliqué. La demande apparaît dans Réservations et deux messages sont dans `storage/outbox`. |
| Demander un pack | Depuis `/offres/sport`, demander le pack de 10. Aucun calendrier n'est proposé. |
| Changer le logo | Téléverser un PNG dans Identité. Il apparaît dans l'en-tête, pas dans le pied de page. Le retirer réaffiche le nom. |
| Modifier un texte | Changer le titre de l'accueil dans Contenu du site, relancer `npm run seed`. Le texte modifié est toujours là. |
| Téléphone vide | Vider le téléphone dans Identité. Aucun numéro ni bouton d'appel n'apparaît sur le site. |
| Mouvement | Sur l'accueil, la photo du hero dézoome, le manifeste se révèle mot à mot, les cartes d'offres s'empilent. Avec « réduire les animations » activé dans le système, la page est fixe et complète. |
| iPhone | Sur un iPhone, le défilement de l'accueil reste fluide et les effets sont visibles. Ce parcours demande un appareil réel et reste à faire par une personne. |
