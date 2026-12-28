# Plan d'implémentation

Plan en lots, exécutable sans décision d'architecture à prendre. Chaque tâche
indique ses fichiers, les sections de specs qu'elle implémente et un critère
« Terminé quand » vérifiable par une commande.

Cadrage (réponse du 27 décembre 2026) : l'application n'est ni distribuée ni
en production. Le code vise directement l'état final, sans migration de
données, sans changement de numéro de version et sans support du comportement
actuel.

Règles permanentes :

- Lire la section de spec citée avant d'écrire le fichier. Les noms cités
  sont contractuels.
- Toute commande s'exécute avec
  `export PATH="/Users/aech-ia/.t3/projects/site-app-elo/.tools/node/bin:$PATH"`.
- Après chaque tâche : `npm run check`. Tout doit être vert.
- Ne jamais lancer `npm run build` (client MySQL). La vérification d'un
  build passe par `npm run build:local`.
- Seul le lot 0 modifie `package.json`, `package-lock.json` et
  `prisma/schema.prisma`. Une unité qui en a besoin s'arrête et le signale.
- Une unité ne touche qu'aux fichiers de ses tâches. Un fichier partagé à
  compléter (registre des réglages, barre latérale) reçoit un ajout minimal,
  signalé dans le message de commit.
- Un fichier ne dépasse pas 400 lignes. Au-delà, scinder par composant.
- Textes d'interface en français, tutoiement côté public. Identifiants de
  code en anglais. Aucun commentaire qui raconte une modification.
- En cas de doute entre deux lectures de la spec, choisir la plus simple et
  la noter dans `specs/journal.md` (une ligne datée par décision).
- Commits au format Conventional Commits, un par tâche, tests verts.
- Une API d'un paquet qui ne se comporte pas comme la spec le suppose
  (`zod` 4, Next.js 16) se vérifie dans `node_modules/<paquet>` ou dans sa
  documentation, puis l'écart se note dans `specs/journal.md`.

## Lot 0 : amorçage

### T0.1 Dépendances, scripts et configuration

Fichiers : `package.json`, `package-lock.json` (`specs/00 §4.12`,
`specs/01 §5`), `eslint.config.mjs`, `next.config.mjs` (redirections de
`specs/06 §1`, en-têtes de `specs/07 §4`), `tsconfig.json`, `.gitignore`
(`storage/`, `prisma/*.db`, `*.tsbuildinfo`), `.env.example`
(`specs/01 §4`). Suppression de `tsconfig.tsbuildinfo`, de `next-auth`, de
`@auth/prisma-adapter` et de toute dépendance sans import.

Terminé quand : `npm ci` réussit, `npm audit --omit=dev --audit-level=high`
sort en code 0, et `node -p "require('next/package.json').version"` affiche
`16.5.3`.

### T0.2 Schéma, base et environnement

Fichiers : `prisma/schema.prisma` (`specs/02 §2`),
`scripts/make-dev-schema.mjs` (`specs/02 §5`), `src/lib/db.ts`,
`src/lib/env.ts` (`specs/01 §4`), `tests/unit/make-dev-schema.test.ts`.

Terminé quand : `npm run db:dev` crée `prisma/dev.db`, et
`node scripts/make-dev-schema.mjs --check` sort en code 0.

### T0.3 Lanceur de tests

Fichiers : `scripts/run-tests.mjs` (`specs/08 §1`), `tests/helpers/db.ts`,
`tests/helpers/http.ts`, `tests/helpers/seed.ts`, `tests/helpers/outbox.ts`
(`specs/08 §3`).

Terminé quand : `npm test` passe avec `tests/unit/make-dev-schema.test.ts`,
et `npm test -- inexistant` sort en code 0 en annonçant zéro fichier.

### T0.4 Nettoyage et squelette des routes

Fichiers : suppression de la liste de `specs/01 §2`. `src/app/layout.tsx`
(`specs/06 §2`). Une page provisoire par route de `specs/06 §1` et de
`specs/05 §1`, qui n'affiche que son titre. Les fichiers du blog sont
conservés et ne compilent qu'avec les imports mis à jour (`specs/07 §6`).

Terminé quand : `npm run check` et `npm run build:local` réussissent, et
`grep -rn "next-auth\|getServerSession" src` ne renvoie rien.

### T0.5 Charte

Fichiers : `tailwind.config.ts`, `src/app/globals.css` (`specs/06 §3`).

Terminé quand : `npm run build:local` réussit et
`grep -c "C8825B\|2E2A27\|FBF7F4" tailwind.config.ts` affiche au moins 3.

## Lot 1 : socle

### T1.1 Gestionnaire commun et erreurs

Fichiers : `src/lib/http/errors.ts`, `src/lib/http/handler.ts`
(`specs/07 §5`), `tests/unit/http.test.ts`.

Terminé quand : `npm test -- http` passe avec une `ApiError` rendue en
`{ error, code }` et une exception inconnue rendue en 500 sans son message.

### T1.2 Protections

Fichiers : `src/lib/security/rate-limit.ts`, `src/lib/security/origin.ts`,
`src/lib/security/escape.ts` (`specs/07 §4`), `tests/unit/escape.test.ts`,
`tests/integration/rate-limit.test.ts`.

Terminé quand : `npm test -- rate-limit` passe avec le sixième appel refusé
en `RateLimited`, et `npm test -- escape` passe avec
`<b>x</b> → &lt;b&gt;x&lt;/b&gt;`.

### T1.3 Session, connexion et garde

Fichiers : `src/lib/auth/session.ts`, `src/lib/auth/password.ts`,
`src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`,
`src/app/api/admin/account/password/route.ts`,
`src/app/api/admin/users/route.ts`, `src/app/api/admin/users/[id]/route.ts`
(`specs/07 §2`), `src/app/admin/login/page.tsx`,
`src/app/admin/(protected)/layout.tsx`, `src/components/admin/Sidebar.tsx`
(`specs/05 §1`, `§2`), `tests/integration/auth.test.ts`,
`tests/integration/admin-guard.test.ts` (`specs/08 §4`).

Terminé quand : `npm test -- auth` passe (connexion, mauvais mot de passe,
blocage au sixième échec, origine étrangère refusée), et
`npm test -- admin-guard` passe en parcourant tous les `route.ts` sous
`src/app/api/admin`.

### T1.4 Réglages

Fichiers : `src/lib/settings/registry.ts` (clés de `specs/02 §4.2` et de
`specs/06 §8`), `src/lib/settings/store.ts` (`specs/02 §4.1`),
`tests/unit/settings.test.ts`.

Terminé quand : `npm test -- settings` passe avec une valeur vide qui reste
vide, une clé inconnue refusée en `UnknownSetting` et une date mal formée
refusée en `InvalidSettingValue`.

### T1.5 Heure de Zurich

Fichiers : `src/lib/time/zurich.ts` (`specs/04 §2`),
`tests/unit/zurich.test.ts`.

Terminé quand : `npm test -- zurich` passe avec les cas chiffrés de
`specs/04 §2`, dont les 28 mars et 31 octobre 2027.

### T1.6 Texte riche

Fichiers : `src/lib/richtext/schema.ts`, `src/lib/richtext/render.tsx`
(`specs/05 §7`), `tests/unit/richtext.test.ts`.

Terminé quand : `npm test -- richtext` passe avec un nœud inconnu ignoré et
un lien `javascript:` refusé par le schéma.

### T1.7 Médias, côté serveur

Fichiers : `src/lib/media/sniff.ts`, `src/lib/media/store.ts`,
`src/app/media/[id]/route.ts` (`specs/05 §8`),
`tests/unit/media-sniff.test.ts`.

Terminé quand : `npm test -- media-sniff` passe avec PNG, JPEG et WebP
reconnus, et un SVG refusé en `UnsupportedMedia`.

## Lot 2 : catalogue et tarifs

### T2.1 Lecture du catalogue

Fichiers : `src/lib/catalog/types.ts`, `src/lib/catalog/queries.ts`
(`specs/03 §2`), `tests/integration/catalog-queries.test.ts`.

Terminé quand : `npm test -- catalog-queries` passe avec une formule masquée
absente de la vue publique et `adminNote` absent de toute vue publique.

### T2.2 Prix

Fichiers : `src/lib/catalog/pricing.ts` (`specs/03 §4`, `§5`),
`tests/unit/pricing.test.ts`.

Terminé quand : `npm test -- pricing` passe avec les cas chiffrés de
`specs/03 §4`, dont le jour de la date limite (tarif de lancement) et le
lendemain (tarif plein).

### T2.3 Catalogue 2027 et script d'initialisation

Fichiers : `prisma/catalogue-2027.ts` (`specs/03 §7`), `prisma/seed.ts`
(`specs/02 §6`), `tests/integration/seed.test.ts`.

Terminé quand : `npm test -- seed` passe (deuxième exécution sans effet), et
`npm run db:dev && SEED_ADMIN_EMAIL=a@b.ch SEED_ADMIN_NAME=A SEED_ADMIN_PASSWORD=motdepasse-long npm run seed`
affiche `créé` pour les comptes, le catalogue et les disponibilités.

## Lot 3 : réservation

### T3.1 E-mails

Fichiers : `src/lib/mail/index.ts`, `src/lib/mail/smtp.ts`,
`src/lib/mail/fake.ts`, `src/lib/mail/templates.ts` (`specs/04 §6`),
`tests/unit/mail-templates.test.ts`.

Terminé quand : `npm test -- mail-templates` passe avec un prénom
`<b>x</b>` échappé dans chaque modèle.

### T3.2 Créneaux

Fichiers : `src/lib/booking/slots.ts` (`specs/04 §4`),
`tests/unit/slots.test.ts`.

Terminé quand : `npm test -- slots` passe avec deux plages le même jour
toutes deux proposées, une exception de fermeture, et aucun créneau à moins
de 12 heures.

### T3.3 Création et routes publiques de réservation

Fichiers : `src/lib/booking/schema.ts`, `src/lib/booking/create.ts`,
`src/app/api/bookings/route.ts`, `src/app/api/availability/route.ts`
(`specs/04 §3`, `§4`), `tests/integration/bookings.test.ts`.

Terminé quand : `npm test -- bookings` passe avec les scénarios
« Réservation sur créneau », « Créneau pris », « Jour demandé » et « Tarif
acquis » de `specs/08 §4`.

### T3.4 Contact et newsletter

Fichiers : `src/app/api/contact/route.ts`,
`src/app/api/newsletter/route.ts`,
`src/app/api/newsletter/unsubscribe/route.ts` (`specs/07 §3`, `§7`),
`tests/integration/contact-newsletter.test.ts`.

Terminé quand : `npm test -- contact-newsletter` passe avec un message
enregistré et notifié, un champ leurre rempli sans création, et une
désinscription refusée sans jeton valide.

## Lot 4 : back-office

### T4.1 API du catalogue et des prix

Fichiers : routes `families`, `offers`, `formulas`, `catalog/reorder`,
`prices`, `prices/[formulaId]/history`, `prices/[formulaId]/restore` sous
`src/app/api/admin/` (`specs/07 §3`, `specs/05 §3`, `§4`),
`src/lib/catalog/admin.ts`, `tests/integration/admin-catalog.test.ts`,
`tests/integration/admin-prices.test.ts`.

Terminé quand : `npm test -- admin-prices` passe avec le scénario « Prix en
lot » de `specs/08 §4` et une restauration du prix précédent, et
`npm test -- admin-catalog` passe.

### T4.2 Écran Offres

Fichiers : `src/app/admin/(protected)/offres/page.tsx`,
`src/components/admin/offers/*` (`specs/05 §3`).

Terminé quand : `npm run check` et `npm run build:local` réussissent.

### T4.3 Écran Tarifs

Fichiers : `src/app/admin/(protected)/tarifs/page.tsx`,
`src/components/admin/prices/*` (`specs/05 §4`),
`tests/unit/price-input.test.ts` (conversion francs vers centimes).

Terminé quand : `npm test -- price-input` passe avec `1 200 → 120000`,
`22,50 → 2250` et `abc` refusé, et `npm run build:local` réussit.

### T4.4 API des réglages et des médias

Fichiers : `src/app/api/admin/settings/route.ts`,
`src/app/api/admin/media/route.ts`, `src/app/api/admin/media/[id]/route.ts`
(`specs/07 §3`, `specs/05 §6`, `§8`),
`tests/integration/admin-settings.test.ts`,
`tests/integration/admin-media.test.ts`.

Terminé quand : `npm test -- admin-settings` et `npm test -- admin-media`
passent, dont un fichier HTML renommé en `.png` refusé et un média encore
référencé non supprimable (`MediaInUse`).

### T4.5 Éditeur de texte riche et téléversement

Fichiers : `src/components/admin/fields/RichTextEditor.tsx`,
`src/components/admin/fields/ImageField.tsx`,
`src/components/admin/fields/resize.ts` (`specs/05 §7`, `§8`).

Terminé quand : `npm run check` et `npm run build:local` réussissent.

### T4.6 Écrans Contenu du site, Identité et Paramètres

Fichiers : `src/app/admin/(protected)/{contenu,identite,parametres}/page.tsx`,
`src/components/admin/settings/*` (`specs/05 §6`, `§2`).

Terminé quand : `npm run check` et `npm run build:local` réussissent.

### T4.7 API de l'activité

Fichiers : routes `bookings`, `availability-rules`,
`availability-exceptions`, `messages`, `testimonials`, `blog` sous
`src/app/api/admin/` (`specs/07 §3`, `§6`, `specs/05 §5`),
`tests/integration/admin-activity.test.ts`.

Terminé quand : `npm test -- admin-activity` passe, dont une annulation qui
supprime les `BookingBucket` et rend le créneau à `GET /api/availability`.

### T4.8 Écrans Réservations, Disponibilités, Messages, Témoignages

Fichiers : `src/app/admin/(protected)/{reservations,disponibilites,messages,temoignages}/page.tsx`,
`src/components/admin/activity/*` (`specs/05 §5`).

Terminé quand : `npm run check` et `npm run build:local` réussissent.

### T4.9 Tableau de bord

Fichiers : `src/app/admin/(protected)/page.tsx` (`specs/05 §1`).

Terminé quand : `npm run build:local` réussit et
`grep -n "admin/messages" "src/app/admin/(protected)/page.tsx"` renvoie une
ligne.

## Lot 5 : socle du site public

### T5.1 Gabarit

Fichiers : `src/app/(public)/layout.tsx`, `src/components/site/Header.tsx`,
`Footer.tsx`, `CookieNotice.tsx`, `SiteImage.tsx`, `nav.ts`,
`contact-links.ts`, `public/placeholders/*` (`specs/06 §2`, `§7`).

Terminé quand : `npm run build:local` réussit et
`grep -rn "logo" src/components/site/Footer.tsx` ne renvoie rien.

### T5.2 Moteur de mouvement

Fichiers : `src/components/motion/math.ts`, `MotionRoot.tsx`,
`Parallax.tsx`, `PinnedScene.tsx`, `WordReveal.tsx`, `CrossFade.tsx`,
`StackCards.tsx` (`specs/06 §4`), `tests/unit/motion-math.test.ts`.

Terminé quand : `npm test -- motion-math` passe avec les cas chiffrés de
`specs/06 §4`, et `grep -rn "background-attachment\|addEventListener(\"scroll\"" src/components`
ne renvoie que `MotionRoot.tsx`.

### T5.3 Composants d'offres

Fichiers : `src/components/offers/OfferCard.tsx`, `PriceTag.tsx`,
`FormulaTable.tsx`, `FamilyTabs.tsx` (`specs/03 §3`, `specs/06 §6`).

Terminé quand : `npm run check` réussit et
`grep -rn "launchPriceCents\|fullPriceCents" src/components/offers` ne
renvoie rien (les composants reçoivent un prix déjà calculé).

## Lot 6 : pages publiques

### T6.1 Accueil

Fichiers : `src/app/(public)/page.tsx`, `src/components/site/home/*`
(`specs/06 §5`).

Terminé quand : `npm run build:local` réussit et aucun fichier de
`src/components/site/home` ne dépasse 400 lignes.

### T6.2 Offres et détail d'une famille

Fichiers : `src/app/(public)/offres/page.tsx`,
`src/app/(public)/offres/[famille]/page.tsx` (`specs/06 §6`,
`specs/03 §3`).

Terminé quand : `npm run build:local` réussit.

### T6.3 À propos, contact, pages légales, 404, plan du site

Fichiers : `src/app/(public)/{a-propos,contact,mentions-legales,confidentialite,cgv}/page.tsx`,
`src/components/site/ContactForm.tsx`, `src/app/not-found.tsx`,
`src/app/sitemap.ts`, `src/app/robots.ts` (`specs/06 §6`).

Terminé quand : `npm run build:local` réussit.

### T6.4 Réservation

Fichiers : `src/app/(public)/reservation/page.tsx`,
`src/components/booking/*` (`specs/04 §5`),
`tests/unit/calendar.test.ts`.

Terminé quand : `npm test -- calendar` passe avec le test
`le jour cliqué est le jour demandé`, et `npm run build:local` réussit.

### T6.5 Rendu public sans mots retirés

Fichiers : `tests/integration/public-content.test.ts` (`specs/08 §4`).

Terminé quand : `npm test -- public-content` passe.

## Lot 7 : recette

### T7.1 Fumée HTTP

Fichiers : `scripts/smoke.sh` (`specs/08 §6`).

Terminé quand : sur une base initialisée, `npx next dev -p 3100` lancé,
`npm run smoke` n'affiche que des lignes `ok`.

### T7.2 Documentation d'exploitation

Fichiers : `README.md` (installation locale, variables, déploiement
Infomaniak avec `prisma db push`, création du premier compte, sauvegarde de
la base et de `UPLOAD_DIR`).

Terminé quand : `grep -n "migrate deploy\|next-auth" README.md` ne renvoie
rien.

### T7.3 Vérification finale

Fichiers : aucun, sauf correctifs.

Terminé quand : tous les contrôles de fin de parcours de `specs/08 §5`
donnent le résultat attendu.

## Lot 8 : finitions avant mise en ligne

Lot ajouté le 28 décembre 2026, après la recette. Il traite les points
laissés ouverts par les jalons J2 et J3 et prépare un premier déploiement sur
une adresse de test chez Infomaniak. Décisions du 28 décembre 2026 : première
mise en ligne sur une adresse de test et non sur `coachelo.ch`, photos de la
branche `origin/updt-design` reprises comme images de départ.

### T8.1 Page 404 rendue par le serveur

Constat `J3-conformite-01` : un `notFound()` levé par une page publique
répond 404 avec un HTML vide, la page à la charte n'apparaît qu'après
exécution du JavaScript.

Fichiers : les pages qui appellent `notFound()` (`src/app/(public)/offres/[famille]/page.tsx`,
`src/app/(public)/blog/*`), `src/app/not-found.tsx`, `next.config.mjs` si
nécessaire, `scripts/smoke.sh`. Toujours ni `middleware.ts` ni `proxy.ts`
(`specs/00 §4.4`). Pistes à vérifier dans `node_modules/next/dist/docs/` :
`generateStaticParams` avec `dynamicParams = false` pour les trois familles,
frontière `not-found.tsx` dans le groupe `(public)`, absence de frontière de
suspension autour de la page, `global-not-found`.

Terminé quand : sur un serveur `next start` après `npm run build:local`,
`curl -s http://localhost:3100/offres/inconnu` répond 404 et son HTML
contient `Page introuvable` sans exécuter de JavaScript, de même pour
`/blog`, et `npm run smoke` porte ces deux contrôles.

### T8.2 Compteurs du tableau de bord

Constat `J2-qualite-06` : un compteur n'affiche pas le nombre de lignes de la
liste ouverte par son lien.

Décision : chaque compteur et la liste qu'il ouvre appellent la même fonction
de `src/lib`, avec le même filtre. Le lien porte ce filtre dans l'URL.

Fichiers : `src/app/admin/(protected)/page.tsx`, les modules de lecture
concernés, `specs/05-back-office.md §1.3` (mise à jour),
`tests/integration/admin-dashboard.test.ts`.

Terminé quand : `npm test -- admin-dashboard` passe en vérifiant, pour chaque
compteur, qu'il vaut le nombre de lignes renvoyé par la lecture de la liste
liée.

### T8.3 Hauteur des scènes épinglées

Constat `J3-conformite-06` : les scènes épinglées de l'accueil grandissent
avec leur contenu (`PIN_FIT`) au lieu de rester à `100vh`.

Décision : l'écart est validé. Un contenu coupé sur un petit téléphone est
pire qu'une scène plus haute que l'écran. La spec est alignée sur le code.

Fichiers : `specs/06-site-public-et-parallax.md §4.4`, `specs/journal.md`,
`specs/revues/J3.md` (statut du constat).

Terminé quand : `grep -n "PIN_FIT" specs/06-site-public-et-parallax.md`
renvoie au moins une ligne, et `specs/revues/J3.md` ne contient plus
`reporté` sur ce constat.

### T8.4 Pages légales complètes

Fichiers : les valeurs par défaut `legal.*` du registre
(`src/lib/settings/registry.ts` ou le module où elles vivent), leurs tests.

Règles de rédaction :

- Aucune section ne renvoie à un texte « à rédiger ».
- Aucun fait inventé : ni numéro d'entreprise, ni adresse postale, ni
  téléphone. Les coordonnées affichées viennent des réglages `brand.*` et
  `contact.*`, lus par la page.
- Mentions légales : éditrice (réglage `brand.name`), hébergeur Infomaniak
  Network SA à Genève, propriété intellectuelle, responsabilité, droit suisse.
- Confidentialité : données collectées par les formulaires de réservation et
  de contact, finalités, durée de conservation, hébergement en Suisse,
  mesure d'audience sans cookie si elle est activée, droits d'accès, de
  rectification et d'effacement selon la loi fédérale sur la protection des
  données, moyen de contact.
- CGV, reprises des règles publiques de la grille 2027 : paiement d'avance
  pour tout pack, carte et accompagnement, annulation gratuite jusqu'à 24
  heures avant, validité datée des packs et des cartes, tarif de lancement
  acquis pour la durée de l'accompagnement, séance de circuit training
  confirmée à partir de 4 inscrits et reportée en cas de pluie forte ou
  d'orage, absence de prise en charge par les assurances complémentaires,
  contre-indications médicales, prix en francs suisses sans TVA facturée.
- L'aide du champ, dans le back-office, rappelle que ces textes doivent être
  relus par une personne compétente en droit suisse avant la mise en ligne
  publique.

Terminé quand : `grep -rn "à rédiger" src` ne renvoie rien, `npm run check`
est vert, et `npm test -- public-content` passe toujours.

### T8.5 Photos de départ

Fichiers : `public/photos/*` (extraites de `origin/updt-design:public/photo-elo/`),
le module des images de repli (`src/components/site/SiteImage.tsx` ou sa
table), les textes alternatifs, suppression des images de remplacement
devenues inutiles.

Règles : regarder chaque photo avant de l'affecter. Une photo par
emplacement (hero, portrait d'À propos, trois lieux, trois familles, méthode
nutrition, appel final), sans répéter la même image sur une même page quand
le choix le permet. Redimensionnement par `sips` à 2 000 px de large au plus
(1 200 px pour les portraits), JPEG qualité 72. Texte alternatif descriptif
et sobre. Une image téléversée dans le back-office reste prioritaire.

Terminé quand : `du -sk public/photos` affiche moins de 6000, aucun fichier
n'y dépasse 600 Ko, le HTML de l'accueil contient `/photos/`, et
`npm test -- public-content` passe.

### T8.6 Préparation du déploiement chez Infomaniak

Fichiers : `deploy/README.md` (guide pas à pas), `deploy/env.production.example`,
`prisma/mysql-init.sql` (produit par
`npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`),
`scripts/predeploy-check.mjs`, `src/app/api/health/route.ts` et son test.

Contenu du guide, à partir de la documentation officielle d'Infomaniak
consultée le jour même et citée avec ses adresses : comment reconnaître dans
le manager si l'hébergement accepte un site Node.js, versions de Node
proposées, création du site Node.js sur une adresse de test (sous-domaine ou
adresse provisoire), création de la base MySQL, variables d'environnement de
`specs/01 §4`, commandes d'installation, de build et de démarrage, port
d'écoute, dossier persistant pour `UPLOAD_DIR`, premier compte par
`npm run seed`, sauvegardes, puis la bascule de `coachelo.ch` comme étape
séparée. Ce que la documentation ne dit pas est écrit comme une inconnue à
vérifier, jamais supposé.

`scripts/predeploy-check.mjs` vérifie les variables obligatoires, la
longueur de `SESSION_SECRET`, la connexion à la base, l'écriture dans
`UPLOAD_DIR` et la version de Node. Il affiche une ligne par contrôle et sort
en code 1 au premier manque. `GET /api/health` répond `{ ok: true }` avec un
accès à la base, sans aucune autre information.

Terminé quand : `npx prisma validate --schema prisma/schema.prisma` réussit,
`grep -c "CREATE TABLE" prisma/mysql-init.sql` égale le nombre de modèles du
schéma, `env -i PATH="$PATH" node scripts/predeploy-check.mjs` sort en code
1 en nommant les variables manquantes, et `npm test -- health` passe.

## Unités d'agent et ordre de dépendance

| Unité | Tâches | Dépend de |
|---|---|---|
| U0 amorçage | T0.1 à T0.5 | |
| U1a sécurité et session | T1.1 à T1.3 | U0 |
| U1b bibliothèques | T1.4 à T1.7 | U0 |
| U2 catalogue | T2.1 à T2.3 | U1b |
| U3 réservation | T3.1 à T3.4 | U1a, U2 |
| UA back-office catalogue | T4.1 à T4.3 | U1a, U2 |
| UB back-office contenu | T4.4 à T4.6 | U1a, U1b |
| UC back-office activité | T4.7 à T4.9 | U3 |
| U6 socle public | T5.1 à T5.3 | U2 |
| U7 accueil | T6.1 | U6 |
| U8 offres | T6.2 | U6 |
| U9 pages de contenu | T6.3 | U6 |
| U10 réservation publique | T6.4 | U6, U3 |
| U11 recette | T6.5, T7.1 à T7.3 | toutes |

```mermaid
flowchart LR
  U0 --> U1a
  U0 --> U1b
  U1b --> U2
  U1a --> U3
  U2 --> U3
  U1a --> UA
  U2 --> UA
  U1a --> UB
  U1b --> UB
  U3 --> UC
  U2 --> U6
  U6 --> U7
  U6 --> U8
  U6 --> U9
  U6 --> U10
  U3 --> U10
  U7 --> U11
  U8 --> U11
  U9 --> U11
  U10 --> U11
  UA --> U11
  UB --> U11
  UC --> U11
```

U1a et U1b avancent ensemble : leurs fichiers sont disjoints. Après U2, les
unités U3, UA et U6 partent ensemble, UB étant déjà partie. Les quatre unités
du lot 6 avancent ensemble.

Jalons de revue :

| Jalon | Après | Axes |
|---|---|---|
| J1 fondation et contrats | U0, U1a, U1b | conformité aux specs, qualité mainteneur |
| J2 chaîne de bout en bout | U2, U3, UA, UB, UC, U6 | conformité aux specs, qualité et cohérence entre lots |
| J3 fin de parcours | U7 à U11 | conformité aux specs, qualité mainteneur |

Plan de commits, une ligne par lot :

| Lot | Commits |
|---|---|
| 0 | `chore: passe à Next.js 16 et retire next-auth`, `feat(db): nouveau schéma`, `test: lanceur node:test`, `refactor: squelette des routes`, `feat(ui): jetons de la charte` |
| 1 | `feat(api): gestionnaire commun`, `feat(security): limite de fréquence et origine`, `feat(auth): session et garde`, `feat(settings): registre`, `feat(time): heure de Zurich`, `feat(richtext): schéma et rendu`, `feat(media): stockage` |
| 2 | `feat(catalog): lecture`, `feat(catalog): prix`, `feat(db): catalogue 2027 et initialisation` |
| 3 | `feat(mail): adaptateurs et modèles`, `feat(booking): créneaux`, `feat(booking): création`, `feat(api): contact et newsletter` |
| 4 | un commit `feat(admin): …` par tâche |
| 5 | `feat(site): gabarit`, `feat(motion): moteur`, `feat(offers): composants` |
| 6 | un commit `feat(site): …` par page ou groupe de pages |
| 7 | `test: fumée HTTP`, `docs: exploitation`, puis les `fix:` de la vérification finale |

## Estimation indicative

Ceci est une estimation, pas un engagement. Exécution par agents en
parallèle : lot 0 environ 1 heure, lots 1 à 3 environ 2 heures, lots 4 et 5
environ 2 heures, lots 6 et 7 environ 2 heures, plus trois jalons de revue.
Ne sont pas comptés : la recette sur iPhone, la saisie des textes et des
photos par Élodie, le déploiement chez Infomaniak et la relecture juridique
des pages légales.
