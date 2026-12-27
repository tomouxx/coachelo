# Architecture

Vue d'ensemble du code après la reprise. Les noms de fichiers, de fonctions et
de routes cités ici sont contractuels : les autres documents et le plan
(`specs/09`) s'y réfèrent.

## 1. Vue d'ensemble

```mermaid
flowchart LR
  V[Visiteuse] --> P["Pages publiques<br/>src/app/(public)"]
  E[Élodie] --> A["Back-office<br/>src/app/admin"]
  P --> L[src/lib]
  A --> API["API<br/>src/app/api"]
  P --> API
  API --> L
  L --> DB[(MySQL / SQLite)]
  L --> FS[(UPLOAD_DIR)]
  L --> M[SMTP ou fake]
```

- Les pages publiques sont des Server Components qui lisent le catalogue et
  les réglages par `src/lib`. Elles n'appellent pas l'API.
- Le back-office affiche des pages serveur qui chargent les données, puis des
  composants clients qui écrivent par l'API `/api/admin/*`.
- `src/lib` porte toute la logique : prix, créneaux, session, e-mails,
  médias. Les gestionnaires de routes ne font que valider, appeler, répondre.

## 2. Arborescence du dépôt

```text
coachelo/
  package.json                    scripts de la section 5
  next.config.mjs                 images.unoptimized, aucune option experimental
  eslint.config.mjs               configuration plate, eslint-config-next/core-web-vitals
  prisma/
    schema.prisma                 source unique, MySQL (specs/02 §2)
    schema.dev.prisma             généré par scripts/make-dev-schema.mjs, jamais édité
    seed.ts                       création seule (specs/02 §6)
    catalogue-2027.ts             contenu de départ du catalogue (specs/03 §7)
  scripts/
    make-dev-schema.mjs           dérive le schéma SQLite (specs/02 §5)
    run-tests.mjs                 prépare la base de test et lance node:test (specs/08 §1)
    smoke.sh                      contrôles HTTP sur un serveur lancé (specs/08 §6)
  src/
    app/
      layout.tsx                  polices, <html lang="fr" data-scroll-behavior="smooth">
      not-found.tsx
      (public)/                   pages publiques (specs/06 §1)
        layout.tsx                Header, Footer, MotionRoot
        page.tsx                  accueil en scènes
        offres/page.tsx
        offres/[famille]/page.tsx
        a-propos/page.tsx
        contact/page.tsx
        reservation/page.tsx
        mentions-legales/page.tsx  confidentialite/page.tsx  cgv/page.tsx
        blog/…                    conservé, renvoie notFound() si feature.blog est faux
      admin/
        login/page.tsx
        (protected)/layout.tsx    requireAdminPage() puis barre latérale
        (protected)/page.tsx      tableau de bord
        (protected)/{reservations,disponibilites,offres,tarifs,temoignages,
                     messages,contenu,identite,parametres,blog}/page.tsx
      api/
        bookings/route.ts  availability/route.ts  contact/route.ts
        newsletter/route.ts  newsletter/unsubscribe/route.ts
        auth/login/route.ts  auth/logout/route.ts
        admin/…                   toutes les routes d'écriture (specs/07 §3)
      media/[id]/route.ts         sert un fichier téléversé (specs/05 §8)
    components/
      site/                       Header, Footer, CookieNotice, RichText
      motion/                     MotionRoot, Parallax, PinnedScene, WordReveal,
                                  CrossFade, StackCards (specs/06 §4)
      offers/                     OfferCard, PriceTag, FormulaTable, FamilyTabs
      booking/                    BookingFlow et ses étapes (specs/04 §5)
      admin/                      écrans du back-office (specs/05)
    lib/
      db.ts                       client Prisma unique
      auth/session.ts  auth/password.ts            (specs/07 §2)
      security/rate-limit.ts  security/origin.ts  security/escape.ts  (specs/07 §4)
      http/errors.ts  http/handler.ts              (specs/07 §5)
      settings/registry.ts  settings/store.ts      (specs/02 §4)
      catalog/queries.ts  catalog/pricing.ts  catalog/types.ts  (specs/03)
      booking/slots.ts  booking/create.ts          (specs/04)
      time/zurich.ts                               (specs/04 §2)
      mail/index.ts  mail/smtp.ts  mail/fake.ts  mail/templates.ts  (specs/04 §6)
      media/store.ts  media/sniff.ts               (specs/05 §8)
      richtext/schema.ts  richtext/render.tsx      (specs/05 §7)
  tests/
    unit/  integration/  helpers/                  (specs/08 §2)
  storage/                        ignoré par git : uploads/, outbox/
  specs/
```

Les documents de thème ajoutent des fichiers dans ces dossiers (par exemple
`src/components/motion/math.ts`, `src/lib/booking/schema.ts`,
`src/components/site/SiteImage.tsx`, `src/app/sitemap.ts`). Leur chemin est
donné dans le document qui les décrit et dans la tâche du plan.

Fichiers supprimés par la reprise : `src/middleware.ts`, `src/lib/auth.ts`,
`src/lib/settings.ts`, `src/lib/availability.ts`, `src/lib/email.ts`,
`src/types/next-auth.d.ts`, `src/components/Providers.tsx`,
`src/app/api/auth/[...nextauth]`, `src/app/api/services`,
`src/app/api/settings`, `src/app/api/upload`, les pages publiques `services`,
`tarifs`, `nutrition`, `temoignages`, `tsconfig.tsbuildinfo`, `public/uploads`.

## 3. Modèle d'exécution

### 3.1 Rendu des pages publiques

Chaque page publique déclare `export const dynamic = "force-dynamic"`. Le
trafic attendu est faible, et le rendu à la demande supprime toute question
d'invalidation : un prix enregistré dans le back-office est visible à la
requête suivante, et le passage au tarif plein se fait à minuit sans tâche
planifiée.

Les lectures sont dédupliquées par requête :

```ts
// src/lib/catalog/queries.ts
export const getCatalog = cache(async (): Promise<Catalog> => { … });
// src/lib/settings/store.ts
export const getSettings = cache(async (): Promise<Settings> => { … });
```

### 3.2 Gestionnaire de route

Tout gestionnaire passe par `handle` (`specs/07 §5`) :

```ts
export const POST = handle(async (req) => {
  await requireAdminApi(req);            // routes /api/admin uniquement
  const input = await parseJson(req, schema);
  const result = await doTheThing(input);
  return json(result, 201);
});
```

`handle` transforme toute `ApiError` en réponse JSON `{ error, code }` et
toute autre exception en 500 avec un message neutre, journalisée par
`console.error`.

### 3.3 Session

`readSession()` lit le cookie, vérifie la signature et renvoie
`{ userId, email, name } | null`. `requireAdminPage()` redirige vers
`/admin/login`. `requireAdminApi(req)` lève `Unauthorized` (401) et vérifie
l'origine de la requête pour toute méthode autre que `GET`
(`specs/07 §2`).

### 3.4 Adaptateurs

| Service | Variable | Valeurs | Défaut |
|---|---|---|---|
| E-mail | `MAIL_TRANSPORT` | `smtp`, `fake` | `fake` si `NODE_ENV` vaut `test` ou `development`, sinon `smtp` |
| Newsletter | `BREVO_API_KEY` | vide ou clé | vide : aucun appel réseau |

L'adaptateur `fake` écrit chaque message dans `OUTBOX_DIR`
(défaut `./storage/outbox`) sous la forme d'un fichier JSON, ce qui permet de
vérifier un envoi dans un test ou à la main.

### 3.5 Concurrence

L'hébergement peut lancer plusieurs processus Node. Aucun état n'est gardé en
mémoire entre deux requêtes : la limite de fréquence et l'anti-doublon de
créneau reposent sur des contraintes d'unicité en base (`specs/02 §2`,
modèles `RateLimit` et `BookingBucket`).

## 4. Variables d'environnement

| Variable | Rôle | Exemple local |
|---|---|---|
| `DATABASE_URL` | connexion Prisma | `file:./dev.db` |
| `SESSION_SECRET` | clé de signature, 32 caractères au moins | chaîne aléatoire |
| `SITE_URL` | origine publique, sert au contrôle d'origine et aux liens des e-mails | `http://localhost:3000` |
| `ADMIN_EMAILS` | destinataires des notifications, séparés par des virgules | |
| `MAIL_TRANSPORT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | e-mail | `MAIL_TRANSPORT=fake` |
| `UPLOAD_DIR`, `OUTBOX_DIR` | dossiers de stockage | `./storage/uploads`, `./storage/outbox` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_NAME`, `SEED_ADMIN_PASSWORD` | premier compte (`specs/02 §6`) | |
| `BREVO_API_KEY`, `BREVO_LIST_ID`, `PLAUSIBLE_DOMAIN` | optionnelles | vides |

`src/lib/env.ts` lit et valide ces variables avec zod au premier accès.
`SESSION_SECRET` absent ou trop court arrête le démarrage avec le message
`SESSION_SECRET manquant ou trop court (32 caractères au moins)`.

## 5. Choix techniques fixés

| Sujet | Choix | Raison |
|---|---|---|
| Cadre | Next.js 16.5.3, App Router, Server Components | `specs/00 §4.2` |
| Rendu public | dynamique à chaque requête | section 3.1 |
| Base | Prisma 5.22.0, MySQL en production, SQLite en local et en test | hébergement et poste local (`specs/00 §2`) |
| Session | JWT HS256 (`jose`) dans un cookie `httpOnly` | `specs/00 §4.3` |
| Contrôle d'accès | dans le layout protégé et dans chaque gestionnaire | `specs/00 §4.4` |
| Validation | zod 4 sur toute entrée | une seule bibliothèque, déjà présente |
| Styles | Tailwind 3.4.19, jetons dans `tailwind.config.ts` | déjà présent, charte de `specs/06 §3` |
| Animation | boucle `requestAnimationFrame` maison, sans bibliothèque | le besoin tient en six composants (`specs/06 §4`) |
| Texte riche | JSON TipTap, rendu par liste fermée de nœuds | `specs/00 §4.5` |
| Images | redimensionnées dans le navigateur, servies par `/media/[id]` | `specs/00 §4.6` |
| Tests | `node:test` et `tsx`, base SQLite jetable | `specs/00 §4.5` |
| Lint | ESLint 9 en configuration plate | `specs/00 §4.2` |

Scripts de `package.json` :

| Script | Commande |
|---|---|
| `dev` | `next dev` |
| `db:dev` | `node scripts/make-dev-schema.mjs && prisma generate --schema prisma/schema.dev.prisma && prisma db push --schema prisma/schema.dev.prisma` |
| `seed` | `tsx prisma/seed.ts` |
| `typecheck` | `tsc --noEmit --incremental false` |
| `lint` | `eslint .` |
| `test` | `node scripts/run-tests.mjs` |
| `check` | `npm run typecheck && npm run lint && npm test` |
| `build:local` | `node scripts/make-dev-schema.mjs && prisma generate --schema prisma/schema.dev.prisma && next build` |
| `build` | `prisma generate && next build` (production, MySQL) |
| `start` | `next start` |
| `smoke` | `bash scripts/smoke.sh` |

`npm run build` n'est jamais lancé sur le poste local : il génère le client
MySQL et casse la base SQLite de développement. La vérification locale d'un
build passe par `npm run build:local`.

## 6. Ce qu'un implémenteur doit garder en tête

- Il n'y a ni `middleware.ts` ni `proxy.ts`. Ne pas en créer.
- `params`, `searchParams`, `cookies()` et `headers()` sont des promesses en
  Next.js 16. Toujours `await`.
- Une page sous `admin/(protected)` n'a pas à revérifier la session, le
  layout le fait. Une route sous `api/admin` le fait toujours elle-même.
- Aucun module de `src/lib` n'importe un composant React, sauf
  `richtext/render.tsx`.
- Aucun état en mémoire de processus : pas de cache global, pas de compteur.
- Un prix ne se formate qu'avec `formatPrice` et ne se choisit qu'avec
  `currentPrice`.
- `prisma/schema.dev.prisma` est un produit. Toute modification se fait dans
  `prisma/schema.prisma`, puis `npm run db:dev`.
- Les commandes s'exécutent avec `../.tools/node/bin` en tête du `PATH`.
