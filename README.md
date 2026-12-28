# Site d'Élodie Duhayon

Site d'Élodie Duhayon, coach sportive et nutrition : pages publiques, réservation de créneaux et back-office. Next.js 16 (App Router), Prisma 5 (MySQL en production, SQLite en local), session JWT signée par `jose`, e-mails par Nodemailer.

Les spécifications sont dans `specs/`. Elles décrivent l'architecture (`specs/01-architecture.md`), le modèle de données (`specs/02-modele-de-donnees.md`) et la recette (`specs/08-tests-et-recette.md`).

## Prérequis

- Node.js 20.9 ou plus récent, avec npm.
- En production, une base MySQL et une boîte SMTP (Infomaniak).
- En local, rien d'autre : la base est un fichier SQLite et les e-mails sont écrits dans un dossier.

## Installation locale

```bash
npm ci
cp .env.example .env
```

Dans `.env`, renseigner au minimum `SESSION_SECRET` (32 caractères au moins, `openssl rand -base64 48`) et laisser `DATABASE_URL="file:./dev.db"` et `MAIL_TRANSPORT="fake"`.

```bash
npm run db:dev     # dérive le schéma SQLite, génère le client, crée prisma/dev.db
SEED_ADMIN_EMAIL=moi@exemple.ch SEED_ADMIN_NAME="Moi" SEED_ADMIN_PASSWORD="au-moins-12-caracteres" npm run seed
npm run dev        # http://localhost:3000, back-office sur /admin/login
```

`npm run db:dev` utilise `prisma/schema.dev.prisma`, généré à partir de `prisma/schema.prisma` par `scripts/make-dev-schema.mjs`. Ce fichier ne s'édite jamais à la main.

Ne lancez pas `npm run build` sur le poste local. Ce script génère le client Prisma MySQL et la base SQLite cesse de fonctionner jusqu'au prochain `npm run db:dev`. Pour vérifier un build en local, utilisez `npm run build:local`.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement |
| `npm run db:dev` | base SQLite locale à jour du schéma |
| `npm run seed` | premier compte, catalogue 2027 et disponibilités, seulement si les tables sont vides |
| `npm run check` | typage, lint et tests (`node:test`, base SQLite jetable, sans réseau) |
| `npm test -- <filtre>` | tests dont le chemin contient le filtre |
| `npm run build:local` | build de vérification avec le client SQLite |
| `npm run smoke [-- <base>]` | contrôles HTTP sur un serveur lancé, `http://localhost:3100` par défaut |
| `npm run build` | build de production (client MySQL), sur le serveur uniquement |
| `npm run start` | serveur de production |

Pour la fumée HTTP en local : base initialisée, `npx next dev -p 3100` dans un terminal, puis `npm run smoke` dans un autre. Chaque contrôle affiche une ligne `ok`. Le script s'arrête en code 1 au premier `ÉCHEC`. `next.config.mjs` coupe l'écriture d'un `AGENTS.md` par `next dev` (`agentRules`, `experimental.agentUpgrade`), et `.gitignore` l'exclut au cas où.

## Variables d'environnement

Le modèle est `.env.example`. `src/lib/env.ts` valide les variables au premier accès.

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | `mysql://UTILISATEUR:MOT_DE_PASSE@HOTE:3306/BASE` en production, `file:./dev.db` en local |
| `SESSION_SECRET` | clé de signature de la session, 32 caractères au moins. Absente ou trop courte, le serveur refuse de démarrer. La changer déconnecte tous les comptes. |
| `SITE_URL` | origine publique (`https://www.elodieduhayon.ch`). Sert au contrôle d'origine des requêtes d'écriture et aux liens des e-mails. Une valeur fausse fait refuser les formulaires. |
| `ADMIN_EMAILS` | destinataires des notifications, séparés par des virgules. Vide, aucune notification n'est envoyée. |
| `MAIL_TRANSPORT` | `smtp` en production, `fake` en local (messages écrits en JSON dans `OUTBOX_DIR`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | serveur d'envoi. Chez Infomaniak : `mail.infomaniak.com`, port 465, `SMTP_SECURE="true"`. |
| `UPLOAD_DIR` | dossier des images téléversées, hors de `public/` |
| `OUTBOX_DIR` | dossier des messages du transport `fake` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_NAME`, `SEED_ADMIN_PASSWORD` | premier compte, lu par `npm run seed` quand aucun compte n'existe. Mot de passe de 12 caractères au moins. |
| `BREVO_API_KEY`, `BREVO_LIST_ID` | facultatives, inscription à la newsletter quand la rubrique est activée |
| `PLAUSIBLE_DOMAIN` | facultative, mesure d'audience sans cookie |
| `TRUSTED_PROXY_HOPS` | facultative, nombre de mandataires de l'hébergeur devant l'application. Renseignée, l'adresse de la visiteuse est lue en partant de la fin de `x-forwarded-for` |

## Déploiement chez Infomaniak

Le guide pas à pas est `deploy/README.md` : savoir quel hébergement on possède, créer la base MySQL et le site Node.js sur une adresse de test, renseigner `.env` à partir de `deploy/env.production.example`, construire, créer les tables, créer le premier compte, vérifier, puis basculer le domaine définitif.

Deux contrôles servent au déploiement :

- `node --env-file=.env scripts/predeploy-check.mjs` (ou `npm run predeploy` quand les variables sont déjà dans l'environnement) vérifie la version de Node, les variables obligatoires, la longueur de `SESSION_SECRET`, `SITE_URL` (https, sans barre finale) et `MAIL_TRANSPORT` (`smtp`), la connexion à la base et l'écriture dans `UPLOAD_DIR`. Il sort en code 1 au premier manque.
- `GET /api/health` répond `{ "ok": true }` quand la base répond, sans autre information.

`prisma/mysql-init.sql` est le SQL de création des tables MySQL, produit par `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`. Il se régénère après toute modification du schéma.

## Sauvegarde

Deux éléments portent les données. Le code se retrouve dans le dépôt.

- La base MySQL contient les comptes, le catalogue, les prix et leur historique, les réservations, les messages, les témoignages et tous les textes du site. Les sauvegardes automatiques d'Infomaniak la couvrent. Pour une copie à soi, faire un export depuis phpMyAdmin ou `mysqldump --single-transaction` avec les accès de `DATABASE_URL`.
- Le dossier `UPLOAD_DIR` contient les images téléversées (logo, photos), référencées par la table `MediaFile`. Une base restaurée sans ce dossier affiche des images manquantes. Le copier en même temps que la base, par exemple avec `tar czf uploads-$(date +%F).tar.gz "$UPLOAD_DIR"`.

Pour restaurer : importer la base, remettre le dossier `UPLOAD_DIR` au même chemin, puis redémarrer le serveur.

En local, la base est le fichier `prisma/dev.db` et les images sont dans `storage/uploads`. Les deux sont ignorés par git.
