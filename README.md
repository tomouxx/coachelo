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

## Déploiement chez Infomaniak

L'hébergement visé est un hébergement mutualisé Infomaniak avec Node.js et MySQL. La version de Node proposée est à relever au moment du déploiement (20.9 au minimum).

### Préparer l'hébergement

1. Dans le Manager, créer la base MySQL et noter l'hôte, le nom de la base, l'utilisateur et le mot de passe.
2. Créer l'adresse d'envoi (`contact@elodieduhayon.ch`) et son mot de passe SMTP.
3. Activer Node.js sur le site, associer le domaine et activer le certificat TLS.
4. Saisir les variables d'environnement de la section précédente avec leurs valeurs de production, dont `MAIL_TRANSPORT="smtp"` et des chemins absolus pour `UPLOAD_DIR` et `OUTBOX_DIR`, en dehors du dossier du code.

### Installer et construire

Sur le serveur, dans le dossier du code :

```bash
npm ci                 # les dépendances de développement servent au build et au seed
npm run build          # génère le client Prisma MySQL puis construit le site
npx prisma db push     # crée les tables d'après prisma/schema.prisma
npm run start          # ou commande de démarrage du gestionnaire Node.js d'Infomaniak
```

Le premier déploiement crée le schéma par `prisma db push`. Il n'y a pas encore de migrations versionnées : elles commenceront après la mise en ligne. Lors d'une mise à jour qui change `prisma/schema.prisma`, relancer `npx prisma db push` après le build, et lire attentivement son avertissement s'il annonce une perte de données.

### Créer le premier compte

Une seule fois, après `prisma db push` :

```bash
SEED_ADMIN_EMAIL=elodie@exemple.ch SEED_ADMIN_NAME="Élodie" SEED_ADMIN_PASSWORD="un-mot-de-passe-long" npm run seed
```

Le script crée le compte si la table des comptes est vide, puis le catalogue 2027 et les disponibilités par défaut si leurs tables sont vides. Il ne modifie jamais une ligne existante, on peut donc le relancer sans risque. Le second compte se crée ensuite depuis le back-office (Paramètres, onglet Comptes).

Se connecter sur `/admin/login`, puis retirer `SEED_ADMIN_PASSWORD` des variables de l'hébergement.

### Vérifier

Depuis un poste quelconque, `bash scripts/smoke.sh https://www.elodieduhayon.ch` lance les mêmes contrôles qu'en local.

À relever au déploiement : la façon dont le mandataire d'Infomaniak transmet `x-forwarded-for`, qui sert de clé aux limites de fréquence (`specs/07 §4.1`).

## Sauvegarde

Deux éléments portent les données. Le code se retrouve dans le dépôt.

- La base MySQL contient les comptes, le catalogue, les prix et leur historique, les réservations, les messages, les témoignages et tous les textes du site. Les sauvegardes automatiques d'Infomaniak la couvrent. Pour une copie à soi, faire un export depuis phpMyAdmin ou `mysqldump --single-transaction` avec les accès de `DATABASE_URL`.
- Le dossier `UPLOAD_DIR` contient les images téléversées (logo, photos), référencées par la table `MediaFile`. Une base restaurée sans ce dossier affiche des images manquantes. Le copier en même temps que la base, par exemple avec `tar czf uploads-$(date +%F).tar.gz "$UPLOAD_DIR"`.

Pour restaurer : importer la base, remettre le dossier `UPLOAD_DIR` au même chemin, puis redémarrer le serveur.

En local, la base est le fichier `prisma/dev.db` et les images sont dans `storage/uploads`. Les deux sont ignorés par git.
