# Vision, périmètre et décisions

Document de cadrage de la reprise du site `coachelo`. Les autres documents du
dossier `specs/` détaillent chaque partie. Lire celui-ci en premier.

Cadrage validé le 27 décembre 2026 : l'application n'est ni distribuée ni en
production. Le code vise directement l'état final, sans migration de données,
sans changement de numéro de version et sans support du comportement actuel.

## 1. Ce que fait l'application

Le site présente les offres d'Élodie Duhayon (sport, nutrition, hybride), prend
les réservations et les demandes, et laisse Élodie modifier seule ses offres,
ses tarifs, ses textes et ses photos.

| Ordre | Étape | Entrée | Sortie (validée) | Moteur par défaut |
|---|---|---|---|---|
| 0 | Consultation | URL publique | page rendue depuis le catalogue et les réglages | Server Components, Prisma |
| 1 | Choix d'une formule | `/offres`, `/offres/[famille]` | identifiant de formule dans l'URL de réservation | liens `?formule=<id>` |
| 2a | Réservation sur créneau | formule `SLOT`, date, créneau, coordonnées | `Booking` `kind=SLOT`, `status=PENDING` (zod, `specs/04 §3`) | `POST /api/bookings` |
| 2b | Demande | formule `REQUEST`, coordonnées | `Booking` `kind=REQUEST`, `status=PENDING` | `POST /api/bookings` |
| 3 | Notification | `Booking` créé | un e-mail à la cliente, un e-mail aux administratrices | adaptateur `smtp`, `fake` en test |
| 4 | Traitement | back-office | `Booking` `CONFIRMED`, `CANCELLED`, `COMPLETED` ou `NO_SHOW` | `/admin/reservations` |
| 5 | Édition | back-office | catalogue, tarifs, réglages, médias modifiés | `/admin/*`, API protégées |

Garanties transverses :

- Toute entrée d'API est validée par un schéma zod avant d'atteindre la base.
- Toute route d'écriture et toute page du back-office vérifient la session
  côté serveur (`specs/07 §2`).
- Le prix affiché est toujours calculé par une seule fonction,
  `currentPrice` (`specs/03 §4`). Aucune page ne recopie un prix.
- Le script d'initialisation ne modifie jamais une ligne existante
  (`specs/02 §6`).

## 2. Contraintes retenues

| Sujet | Contrainte |
|---|---|
| Hébergement | Infomaniak mutualisé, Node.js et MySQL (réponse du 27 décembre 2026). La version de Node proposée par l'hébergeur reste à relever au déploiement. Le code tourne sur Node 20.9 ou plus. |
| Poste local | macOS, Node 20.20.2 dans `../.tools/node`, base SQLite. Ni Homebrew, ni Docker, ni MySQL local. |
| Images | Pas de `sharp` sur l'hébergement (`next.config.mjs:13-16` du code actuel). Aucun traitement d'image côté serveur. |
| Langue | Français, tutoiement. Une seule langue. |
| Paiement | Aucun paiement en ligne. La grille 2027 prévoit un paiement d'avance par QR-facture, hors site. |
| Données | Données personnelles des clientes hébergées en Suisse, chez Infomaniak. Aucun service tiers ne reçoit de donnée de visiteuse, sauf Brevo si la newsletter est activée et Plausible si `PLAUSIBLE_DOMAIN` est défini (mesure d'audience sans cookie, `specs/07 §7`). |
| Utilisatrices du back-office | Deux comptes. Élodie n'est pas technique : aucun écran ne demande de HTML ni de ligne de commande. |

## 3. Hors périmètre de la première version

- Paiement en ligne, facturation, bons cadeaux payés sur le site. Le bon
  cadeau mène au formulaire de contact.
- Espace cliente et application « assistant ».
- Reprise des textes déjà saisis par Élodie dans une ancienne base. Les
  textes repartent des valeurs par défaut de `specs/06 §8`.
- Migrations Prisma versionnées. Le premier déploiement utilise
  `prisma db push`. Les migrations commencent après la mise en ligne.
- Blog : masqué par le réglage `feature.blog`. Le code du blog est conservé
  tel quel et n'est ni redessiné ni revu. L'interrupteur reste dans
  Paramètres, avec un avertissement : le rendu HTML du blog doit être
  sécurisé avant de le réactiver (`specs/07 §6`).
- Envoi de newsletters et rappels automatiques la veille d'une séance.
- Optimisation d'images côté serveur et CDN.
- Prise en charge par les assurances, agrément ASCA ou RME.

## 4. Décisions prises après vérification

Ces points corrigent ou précisent le backlog `../docs/backlog-coachelo.html`
(46 stories `US-01` à `US-46`). Chaque décision est vérifiable sur les sources
de la section 8.

### 4.1 La production ne sert pas ce code

`curl https://coachelo.ch/` renvoie une page portant
`generator: Infomaniak Site Creator`, et `/api/services` y répond 404 (relevé
le 27 décembre 2026).

Conséquences :

- Aucune donnée à préserver. Le schéma est réécrit en place (`specs/02`).
- Le modèle `Service`, le modèle `SiteSetting`, le modèle `PageContent` et
  les réglages `tarif_plan*` disparaissent sans chemin de migration.

### 4.2 Next.js 14 est remplacé par Next.js 16.5.3

Le backlog demandait Next.js 14.2.25 ou plus (`US-31`). `npm audit` du
27 décembre 2026 montre que la dernière version 14 (14.2.35) reste couverte
par plus de vingt avis de sécurité, dont trois critiques, corrigés seulement
en 15.5.x et 16.x. La seule version hors de toutes les plages est 16.5.3.

Conséquences :

- React passe en 19.3.1. `params`, `searchParams`, `cookies()` et `headers()`
  sont asynchrones et s'attendent avec `await`.
- `middleware.ts` s'appelle `proxy.ts` en version 16. Ce projet n'en a pas
  (4.4).
- `next lint` n'existe plus. Le lint passe par la CLI ESLint 9 en
  configuration plate (`eslint.config.mjs`).
- `eslint-config-next` 16 active `react-hooks/set-state-in-effect` en
  erreur. Le code s'y conforme, la règle n'est pas désactivée.
- Turbopack est le moteur par défaut de `next dev` et `next build`. Aucune
  configuration webpack.
- Next.js 16 ne force plus `scroll-behavior`. L'attribut
  `data-scroll-behavior="smooth"` est posé sur `<html>` (`specs/06 §2`).

### 4.3 NextAuth est retiré

`next-auth` 4.24.15 déclare `nodemailer ^7.0.7` en dépendance paire. Or les
avis sur `nodemailer` ne sont corrigés qu'à partir de 10.1.4. Les deux ne
s'installent pas ensemble. `iron-session` 9.1.1 exige Node 22.13.

Conséquences :

- La session est un jeton JWT HS256 signé avec `jose` 6.3.1, posé dans un
  cookie `httpOnly` (`specs/07 §2`).
- `@auth/prisma-adapter` et `next-auth` sortent de `package.json`.
- Le changement de mot de passe et la limite de tentatives sont des écrans
  et des routes du projet (`US-37`).

### 4.4 Le contrôle d'accès ne passe plus par un middleware

Sur le code actuel, `/admin` répond 200 sans session (le filtre ne couvre pas
l'adresse exacte) et l'en-tête `x-middleware-subrequest` ouvre
`/admin/reservations` (CVE-2025-29927). Les deux ont été reproduits en local.

Conséquences :

- Le projet n'a ni `middleware.ts` ni `proxy.ts`.
- `src/app/admin/(protected)/layout.tsx` appelle `requireAdminPage()`. Chaque
  gestionnaire d'API d'écriture appelle `requireAdminApi()` en première
  ligne (`specs/07 §2`).
- Un test d'intégration parcourt toutes les routes d'administration sans
  session (`specs/08 §4`).

### 4.5 Les outils restent compatibles Node 20

`vitest` 5.1.2 et `sanitize-html` 2.19.0 exigent Node 22.12.

Conséquences :

- Les tests utilisent le lanceur intégré `node:test` avec `tsx` 4.23.16
  (`specs/08 §1`).
- Aucun HTML saisi n'est stocké. Le texte riche est un document JSON TipTap,
  rendu par un composant qui ne connaît qu'une liste fermée de nœuds
  (`specs/05 §7`). `dangerouslySetInnerHTML` est interdit hors du blog masqué.

### 4.6 Les photos ne vont plus dans `public/`

La documentation de Next.js précise que seuls les fichiers présents dans
`public` au moment du build sont servis. Le code actuel y écrit les
téléversements.

Conséquences :

- Les fichiers vont dans `UPLOAD_DIR` (défaut `./storage/uploads`), hors de
  `public`, et sont servis par `GET /media/[id]` (`specs/05 §8`).
- Le navigateur redimensionne l'image avant l'envoi, puisque le serveur ne
  peut pas le faire.
- Le serveur vérifie les octets d'en-tête du fichier, pas le type annoncé.

### 4.7 Les réglages vivent dans le code, la base ne garde que les écarts

Le script d'initialisation actuel réécrit chaque texte à chaque exécution, et
le cache des réglages renvoie des rubriques vides (`src/lib/settings.ts:20-23`).
C'est la cause probable des textes perdus par Élodie (`US-16` à `US-18`).

Conséquences :

- La liste des réglages, leurs libellés, leurs types et leurs valeurs par
  défaut sont un registre TypeScript (`specs/02 §4`).
- La table `Setting` ne contient que les valeurs modifiées par Élodie.
- Aucun cache applicatif. La lecture est dédupliquée par requête avec
  `cache()` de React.
- `US-16` (retrouver les anciens textes) devient une vérification manuelle
  hors plan : si une base MySQL existe chez Infomaniak, Élodie y relit ses
  textes et les ressaisit.

### 4.8 Les dates de réservation sont des jours civils de Zurich

Le calendrier actuel convertit la date locale en UTC avant de la couper.
Cliquer sur le 28 envoie le 27 (reproduit en local).

Conséquences :

- Un jour s'échange toujours sous la forme `YYYY-MM-DD`. Une heure de la
  journée est un nombre de minutes depuis minuit, heure de Zurich.
- La conversion vers un instant UTC est faite par `zurichToUtc`
  (`specs/04 §2`), testée sur les deux changements d'heure.

### 4.9 Le catalogue a trois niveaux et suit la grille 2027

La grille `../docs/CoachElo_Offres_et_tarifs_2027.pdf` compte trois familles,
neuf offres et plusieurs formules par offre, avec un tarif de lancement
jusqu'au 30 avril 2027 et un tarif plein ensuite. Le backlog initial
décrivait deux niveaux.

Conséquences :

- Modèles `OfferFamily`, `Offer`, `Formula` (`specs/02 §2`).
- Décisions du 27 décembre 2026 : intitulé « Coach sportive & Nutrition »,
  aucune mention du domicile sur le site, créneau pour les rendez-vous
  ponctuels et demande pour les packs.
- Trois écarts par rapport à la grille, repris en section 7 : les deux
  lignes en attente d'Anatis sont créées masquées, aucun montant d'économie
  n'est affiché sur les formules hybrides, le module spécialisé liste trois
  spécialisations.
- Les informations internes de la grille (revenu horaire, rétrocession,
  règles de remise) n'entrent ni dans la base ni dans le code.

### 4.10 Le parallax ne repose plus sur `background-attachment: fixed`

Le code actuel l'utilise quatre fois. Can I use classe iOS Safari en prise en
charge partielle et signale un retard d'affichage sur mobile.

Conséquences :

- Les effets passent par `position: sticky` et par `transform`, pilotés par
  une seule boucle `requestAnimationFrame` (`specs/06 §4`).
- La référence visuelle est le projet Stitch « Coachelo, refonte parallax »,
  accueil en version longue. Les captures sont dans `specs/maquettes/`.

### 4.11 Un seul schéma de base

Le code actuel tient à la main `schema.prisma` (MySQL) et `schema.dev.prisma`
(SQLite).

Conséquences :

- `prisma/schema.prisma` est la seule source. `scripts/make-dev-schema.mjs`
  en dérive `prisma/schema.dev.prisma`, qui n'est jamais édité.
- Le schéma n'utilise que des types communs aux deux moteurs : pas d'`enum`,
  pas de `Json`. Les valeurs fermées sont des chaînes validées par zod.

### 4.12 Versions de référence (relevées le 27 décembre 2026 sur le registre npm)

| Paquet | Version | Note |
|---|---|---|
| next | 16.5.3 | Node 20.9 ou plus |
| react, react-dom | 19.3.1 | |
| typescript | 5.9.3 | `eslint-config-next` 16.5.3 exige une version inférieure à 6.1 |
| eslint | 9.39.5 | configuration plate |
| eslint-config-next | 16.5.3 | |
| prisma, @prisma/client | 5.22.0 | dernière version 5, aucun avis `npm audit` |
| zod | 4.6.7 | corrige l'avis sur les versions inférieures à 4.6.6 |
| jose | 6.3.1 | session |
| bcryptjs | 2.4.3 | déjà présent |
| nodemailer | 11.4.1 | Node 20 ou plus |
| @tiptap/react, @tiptap/starter-kit, @tiptap/pm, @tiptap/extension-link, @tiptap/extension-text-align | 2.27.3 | éditeur du back-office |
| tailwindcss | 3.4.19 | |
| lucide-react | 0.460.0 | déjà présent, accepte React 19 |
| tsx | 4.23.16 | exécution des tests et du script d'initialisation |

Node 20 est retenu comme plancher : c'est la version installée sur le poste,
et chaque paquet du tableau l'accepte. `prisma` 8, `typescript` 7 et
`tailwindcss` 4 existent mais changent de modèle de configuration. Ils
restent hors de cette reprise.

## 5. Principes de conception

1. La session se vérifie là où la donnée se lit. Aucune page ni route ne
   compte sur un filtre placé devant elle.
2. Un prix a une seule source. Les montants sont des entiers en centimes, et
   seule `currentPrice` décide du tarif en vigueur.
3. Le contenu d'Élodie n'est jamais écrasé par le code. Le script
   d'initialisation crée ce qui manque et ne touche à rien d'autre.
4. Un jour est une chaîne `YYYY-MM-DD`, une heure est un nombre de minutes à
   Zurich. Un objet `Date` n'apparaît qu'au moment d'écrire en base.
5. Le site reste lisible sans JavaScript et sans animation. Le mouvement est
   une couche ajoutée, coupée par `prefers-reduced-motion`.
6. Chaque service externe passe par un adaptateur choisi par variable
   d'environnement, avec une variante `fake` pour tester sans réseau
   (e-mail, Brevo).
7. Un écran du back-office dit toujours ce qui s'est passé : enregistré,
   refusé avec la raison, ou erreur.

## 6. Glossaire

| Terme | Définition |
|---|---|
| Famille | Premier niveau du catalogue : Sport, Nutrition, Hybride, et le groupe À la carte. Modèle `OfferFamily`. |
| Offre | Deuxième niveau, par exemple « Coaching en salle ». Modèle `Offer`. |
| Formule | Ligne de prix d'une offre, par exemple « Pack de 10 séances ». Modèle `Formula`. |
| Formule mise en avant | Formule dont le prix s'affiche en grand sur la carte de l'offre. |
| Tarif de lancement | Prix valable jusqu'à la date du réglage `pricing.launchUntil`, incluse. |
| Tarif plein | Prix valable à partir du lendemain de cette date. |
| Créneau | Rendez-vous réservable sur le calendrier (`bookingMode=SLOT`). |
| Demande | Réservation sans créneau, traitée par Élodie (`bookingMode=REQUEST`). |
| Réglage | Valeur éditable du site, déclarée dans le registre (`specs/02 §4`). |
| Scène | Section de page pleine hauteur qui porte un effet de défilement (`specs/06 §4`). |
| Back-office | Les pages sous `/admin`. |

## 7. Décisions en attente d'Élodie

La valeur par défaut est appliquée par le code. Chacune se change dans le
back-office sans développement.

| Sujet | Valeur appliquée | Où la changer |
|---|---|---|
| Ligne de certification | « Infirmière diplômée · Fitness Trainer certifiée FITSPRO » | Identité |
| Séance à l'unité et pack de 5 en salle | créés masqués, en attente d'Anatis | Tarifs |
| Montant d'économie des formules hybrides | non affiché | texte de l'offre |
| Modules de nutrition spécialisée | trois (sportive, féminine, seniors) | texte de l'offre |
| Blog | masqué | Paramètres, rubriques |
| Newsletter | masquée | Paramètres, rubriques |
| Longs textes justifiés | oui à partir de 768 px de large | éditeur de texte |
| Durée de l'appel découverte | 20 minutes (grille 2027) | Tarifs |
| Logo | aucun fichier fourni, le nom s'affiche en toutes lettres | Identité |

## 8. Sources vérifiées

- Avis de sécurité CVE-2025-29927 : https://github.com/advisories/GHSA-f82v-jwr5-mffw
- Guide de migration Next.js 16 : https://nextjs.org/docs/app/guides/upgrading/version-16
- Fichiers statiques de Next.js : https://nextjs.org/docs/14/app/building-your-application/optimizing/static-assets
- Prise en charge de `background-attachment` : https://caniuse.com/background-attachment
- Registre npm, commandes `npm view <paquet> version engines peerDependencies`
  et `npm audit --omit=dev`, exécutées le 27 décembre 2026.
- Grille tarifaire : `../docs/CoachElo_Offres_et_tarifs_2027.pdf`.
- Backlog et audit : `../docs/backlog-coachelo.html`.
