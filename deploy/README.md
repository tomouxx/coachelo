# Déployer le site chez Infomaniak

Ce guide met le site en ligne sur une adresse de test, puis, dans une étape à part, sur `coachelo.ch`. Il suit la documentation officielle d'Infomaniak consultée le 28 décembre 2026 (liste des pages en fin de document). Quand cette documentation ne dit rien sur un point, le guide l'écrit comme une inconnue à vérifier, sans la combler par une supposition. Les inconnues sont regroupées à la section 13.

Ce qui a été vérifié sur le poste de développement, et ce qui ne l'a pas été :

- Le schéma MySQL (`prisma/schema.prisma`) n'a été vérifié que par `prisma validate` et par le SQL qu'en tire Prisma (`prisma/mysql-init.sql`, 16 tables). Aucune base MySQL n'existe sur ce poste. La première création réelle des tables se fera donc chez Infomaniak.
- Le build de production (`npm run build`, client Prisma MySQL) n'a jamais été lancé sur ce poste. Seul le build de vérification avec SQLite (`npm run build:local`) l'a été. Le premier vrai build se fera chez Infomaniak.
- `scripts/predeploy-check.mjs` et `GET /api/health` sont testés en local, contre SQLite.

Les commandes de ce guide se tapent dans la console SSH de l'hébergement (étape 4.3), sauf mention contraire.

## 1. Savoir quel hébergement vous avez

Le site a besoin de deux choses : un site Node.js et une base MySQL. Chez Infomaniak, un site Node.js s'ajoute à un hébergement Web mutualisé ([FAQ 2537], [FAQ 2019]).

1. Connectez-vous au Manager, puis ouvrez Hébergements & sites : https://manager.infomaniak.com/v3/ng/products/web/hosting
2. Regardez la liste.
   - Elle est vide : vous n'avez pas d'hébergement Web (seulement un domaine, une messagerie ou autre). Passez au point « Si rien ne convient ».
   - Le produit s'appelle Starter : c'est l'hébergement gratuit de 10 Mo livré avec un domaine. Il ne sert que des pages HTML, sans base de données ([FAQ 2019]). Il ne convient pas.
   - Le produit est un Site Creator seul : il ne convient pas non plus.
   - Le produit est un hébergement Web : continuez.
3. Cliquez sur le nom de l'hébergement, puis sur le bouton bleu Ajouter. Choisissez un projet de type technologies avancées, puis Suivant ([FAQ 2537]). Si Node.js figure dans la liste, l'hébergement accepte un site Node.js. Notez les versions de Node proposées dans ce même écran, puis abandonnez l'assistant : le site se crée à l'étape 4, une fois la base prête.
4. Dans le menu de gauche de l'hébergement, vérifiez qu'il existe une entrée Bases de données (ou MariaDB) ([FAQ 1981]) et une entrée FTP / SSH ([FAQ 1982]).
5. Si l'hébergement est rattaché à un Serveur Cloud, sachez qu'un site Node.js installé sur un hébergement Web au sein d'un Serveur Cloud ne profite pas des ressources garanties de ce serveur ([FAQ 2537]).

Si rien ne convient : commandez un hébergement Web Infomaniak (la page des offres est https://www.infomaniak.com/fr/hebergement/web) et ajoutez-y un site Node.js. La FAQ comparative indique que l'hébergement mutualisé offre 250 Go au moins et qu'on peut y ajouter un site Node.js ([FAQ 2019]). Le prix, le nombre de sites Node.js inclus et le coût d'un site Node.js supplémentaire sont à lire au moment de la commande : les pages consultées ne les donnent pas de façon sûre.

La version de Node doit être 20.9 ou plus récente (exigence de Next.js 16). Infomaniak recommande une version LTS ([FAQ 2535]). Choisissez la LTS la plus récente proposée, par exemple 22 si elle figure dans la liste. Les guides d'Infomaniak citent les versions 22, 23 et 24 ([FAQ 2612]), mais aucune page consultée ne donne la liste complète.

## 2. Choisir l'adresse de test

La première mise en ligne ne se fait pas sur `coachelo.ch`. Deux possibilités :

- Un sous-domaine d'un domaine que vous possédez, par exemple `test.coachelo.ch`. L'assistant de création accepte un sous-domaine d'un domaine déjà acquis ([FAQ 2537]). C'est la voie conseillée : l'adresse est stable et reçoit un certificat TLS.
- L'adresse de prévisualisation (`XXX.preview.infomaniak.website`), visible dans le site, menu Avancé ([FAQ 2060]). Infomaniak précise qu'elle peut changer à tout moment, et la page ne dit pas si elle existe pour un site Node.js. Elle ne convient donc pas comme `SITE_URL`.

Le site exige le HTTPS en production : le cookie de session est marqué `Secure`, et `SITE_URL` sert au contrôle d'origine des formulaires. Activez le certificat SSL du sous-domaine depuis le tableau de bord du site ([FAQ 2537]).

## 3. Créer la base MySQL

1. Dans l'hébergement, menu Bases de données, bouton Ajouter une base de données ([FAQ 1981]).
2. Créez un utilisateur pour cette base et donnez-lui les droits d'administration. `prisma db push` crée des tables, des index et des clés étrangères, ce qui demande les droits CREATE, INDEX, ALTER et REFERENCES, rangés par Infomaniak dans les droits d'administration ([FAQ 1981]).
3. Notez les quatre valeurs affichées : le nom de la base (forme `XXXX_nom`), l'utilisateur (forme `XXXX_utilisateur`), son mot de passe et l'hôte (forme `XXXX.myd.infomaniak.com`), avec la version du serveur ([FAQ 1981]).

Elles forment `DATABASE_URL` :

```
mysql://XXXX_utilisateur:MOT_DE_PASSE@XXXX.myd.infomaniak.com:3306/XXXX_nom
```

Le port 3306 est celui de MySQL par défaut. La page d'Infomaniak ne le cite pas : vérifiez-le à l'écran de la base. Un caractère spécial du mot de passe (`@ : / ? # %`) s'écrit encodé dans l'adresse, par exemple `@` devient `%40`.

## 4. Créer le site Node.js

### 4.1 Assistant de création

Dans l'hébergement : Ajouter, technologies avancées, Node.js, version choisie à l'étape 1, puis le sous-domaine de l'étape 2 ([FAQ 2537]). Choisissez la méthode personnalisée, qui permet d'importer le code et de définir vous-même les commandes, le point d'entrée et le port.

Trois façons d'importer le code ([FAQ 2537]) :

- Depuis un dépôt Git (GitHub, GitLab ou autre). Pour un dépôt privé, Infomaniak prévoit des identifiants dans l'adresse, sous la forme `https://utilisateur:jeton@…`. Utilisez un jeton en lecture seule, limité à ce dépôt et à durée limitée, jamais votre mot de passe.
- Par une archive ZIP du dépôt.
- Par SSH ou SFTP.

Branche à déployer : `reprise-2027`, ou `main` une fois la reprise fusionnée.

### 4.2 Paramètres Node.js

Dans le site : Gérer les paramètres avancés, onglet Node.js ([FAQ 2535]).

| Champ | Valeur |
|---|---|
| Dossier d'exécution | `./` (le dossier qui contient `package.json`) |
| Commande de build | `npm ci --include=dev && npm run build` |
| Commande de lancement | `npm run start` |
| Port d'écoute | celui que propose le Manager, par exemple `3000` |
| Version de Node.js | la LTS retenue à l'étape 1 |

Pourquoi ces valeurs :

- `npm run build` exécute `prisma generate && next build`, qui génère le client MySQL puis construit le site. Le build a besoin des dépendances de développement (Prisma, TypeScript, Tailwind), d'où `--include=dev`, qui les installe même si `NODE_ENV` vaut `production`.
- `npm run start` lance `next start`. Infomaniak transmet le port choisi par la variable `PORT` ([FAQ 2535]), et `next start` lit justement `PORT` et écoute sur toutes les interfaces. Rien n'est à changer dans le code.
- Après tout changement de ces champs, redémarrez l'application depuis le tableau de bord, sinon il n'est pas pris en compte ([FAQ 2535]).

Infomaniak indique que la commande de build tourne dans un environnement séparé ([FAQ 2535]). Deux points restent à vérifier lors du premier build (section 13) : ce build voit-il le fichier `.env` de l'étape 5, et a-t-il accès au réseau pour télécharger les moteurs Prisma pendant `npm ci` ? En cas d'échec, lancez les mêmes commandes à la main par SSH (étape 7).

### 4.3 Compte SSH

Aucun compte SSH n'est créé pour un site Node.js. Créez-en un : hébergement, menu FTP / SSH, Ajouter, en choisissant l'environnement du site Node.js à l'étape 6 du formulaire ([FAQ 1982]). Connexion ensuite par le bouton Console SSH du Manager, ou depuis un terminal avec `ssh utilisateur@XXXX.ftp.infomaniak.com` ([FAQ 1941]).

Dans la console, `pwd` affiche le dossier courant et `whereis node npm mysqldump` montre quels outils sont installés ([FAQ 1941]). Le chemin absolu de l'hébergement et du site s'affiche aussi dans le Manager, section Informations ([FAQ 2093]). Les guides d'Infomaniak montrent un code de site Node.js sous `/srv/customer` ([FAQ 2612]), sans dire si ce chemin vaut pour tous les sites : relevez le vôtre.

## 5. Variables d'environnement

La documentation d'Infomaniak sur les sites Node.js ne décrit pas de champ pour les variables d'environnement, à part `PORT` ([FAQ 2535]). Le guide n8n les place au début de la commande de lancement ([FAQ 2612]). Ce site utilise plutôt un fichier `.env` dans le dossier d'exécution, parce que trois programmes le lisent tous seuls : `next start`, la commande `prisma` et `npm run seed`.

1. Copiez `deploy/env.production.example` sous le nom `.env` dans le dossier d'exécution :

   ```bash
   cp deploy/env.production.example .env
   chmod 600 .env
   ```

2. Remplacez chaque valeur entre chevrons. Le tableau des variables est dans `README.md` (section Variables d'environnement), leur contrat dans `specs/01-architecture.md` §4.
3. `SITE_URL` vaut l'adresse de test exacte, en `https://`, sans barre finale.
4. `SESSION_SECRET` se génère dans la console avec `openssl rand -base64 48`.
5. `MAIL_TRANSPORT="smtp"` avec la boîte d'envoi Infomaniak (`mail.infomaniak.com`, port 465, `SMTP_SECURE="true"`).

`.env` est ignoré par git. Une inconnue reste à lever (section 13) : un redéploiement depuis Git par le Manager conserve-t-il les fichiers non suivis comme `.env` ? Gardez-en une copie hors du dossier du code.

## 6. Dossier persistant des images

Les images téléversées depuis le back-office vont dans `UPLOAD_DIR`, et la table `MediaFile` les référence. Ce dossier doit survivre aux redéploiements : placez-le hors du dossier du code, à côté de lui.

```bash
mkdir -p ../coachelo-data/uploads ../coachelo-data/outbox
cd ../coachelo-data && pwd    # chemin absolu à recopier
cd -
```

Dans `.env`, `UPLOAD_DIR` et `OUTBOX_DIR` reçoivent ces chemins absolus suivis de `/uploads` et `/outbox`. `OUTBOX_DIR` ne sert qu'au transport `fake` et reste vide en production.

## 7. Installer, construire et créer les tables

Si le build du Manager (étape 4.2) a réussi, sautez les deux premières commandes.

```bash
npm ci --include=dev
npm run build
npx prisma db push
```

`npx prisma db push` crée les 16 tables d'après `prisma/schema.prisma`, avec l'utilisateur de `DATABASE_URL`. Il n'existe pas encore de migrations versionnées. Elles commenceront après la mise en ligne.

Si `prisma db push` ne peut pas tourner sur l'hébergement, créez les tables à la main avec `prisma/mysql-init.sql` : menu Bases de données, flèche à droite de Bases de données, Se connecter à phpMyAdmin ([FAQ 2179]), base choisie, onglet Importer. Ce fichier est produit par :

```bash
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > prisma/mysql-init.sql
```

Il doit être régénéré après toute modification de `prisma/schema.prisma`.

Puis démarrez (ou redémarrez) l'application depuis le tableau de bord du site. En cas d'erreur, la console d'exécution du tableau de bord affiche les messages du démarrage ([FAQ 2536]).

## 8. Créer le premier compte

Renseignez `SEED_ADMIN_EMAIL`, `SEED_ADMIN_NAME` et `SEED_ADMIN_PASSWORD` (12 caractères au moins) dans `.env`, puis :

```bash
npm run seed
```

Le script crée le compte si aucun compte n'existe, puis le catalogue 2027 et les disponibilités par défaut si leurs tables sont vides. Il ne modifie jamais une ligne existante. Connectez-vous sur `https://ADRESSE_DE_TEST/admin/login`, puis effacez `SEED_ADMIN_PASSWORD` du fichier `.env`. Le second compte se crée dans le back-office (Paramètres, onglet Comptes).

## 9. Vérifier

Sur le serveur, dans le dossier d'exécution :

```bash
node --env-file=.env scripts/predeploy-check.mjs
```

Le script lit l'environnement du processus, d'où l'option `--env-file=.env`. Il affiche une ligne `ok` par contrôle : version de Node, variables obligatoires, longueur de `SESSION_SECRET`, `SITE_URL` en `https://` sans barre finale et `MAIL_TRANSPORT` à `smtp`, connexion à la base, écriture dans `UPLOAD_DIR`. Au premier manque, il affiche une ligne `MANQUE` qui nomme le problème et s'arrête en code 1. `npm run predeploy` lance le même script sans lire `.env`, pour le cas où les variables sont déjà dans l'environnement.

Depuis n'importe quel poste :

```bash
curl -s https://ADRESSE_DE_TEST/api/health     # {"ok":true}
bash scripts/smoke.sh https://ADRESSE_DE_TEST
```

`/api/health` répond `{"ok":true}` après un aller-retour vers la base, et une erreur 500 au message neutre si la base ne répond pas. Il ne donne aucune autre information. `scripts/smoke.sh` joue les contrôles HTTP de la recette.

Testez enfin à la main une réservation et un message de contact, et vérifiez que les notifications arrivent bien aux adresses de `ADMIN_EMAILS`.

## 10. Mettre à jour le site

1. Récupérez le nouveau code (bouton de build du Manager si le site suit un dépôt Git, sinon par SSH ou ZIP).
2. Relancez `npm ci --include=dev && npm run build`.
3. Si `prisma/schema.prisma` a changé, lancez `npx prisma db push` et lisez son avertissement s'il annonce une perte de données.
4. Redémarrez l'application depuis le tableau de bord.

Le guide n8n d'Infomaniak conseille de ne pas supprimer `node_modules` lors d'un build par le Manager ([FAQ 2612]). Le Manager signale par un avertissement une version de Node qui approche de la fin de son support ([FAQ 2534]).

## 11. Sauvegardes

Deux éléments portent les données : la base MySQL et le dossier `UPLOAD_DIR`. Une base restaurée sans les images affiche des images manquantes.

- Infomaniak sauvegarde chaque jour et garde les 7 dernières sauvegardes dans le Manager. Il n'en existe pas d'autre ([FAQ 250]).
- Une base seule se restaure par Restaurer, type Restauration avancée ([FAQ 1960]). Des fichiers se restaurent depuis le dossier `/backups` de Web FTP ([FAQ 1655]).
- Une copie à soi : export de la base depuis le menu Bases de données (fichier `.sql.gz`, lien reçu par e-mail) et téléchargement des fichiers par Web FTP ([FAQ 384]). Par SSH, si `mysqldump` est présent : `mysqldump --single-transaction` avec les accès de `DATABASE_URL`, puis `tar czf uploads-$(date +%F).tar.gz "$UPLOAD_DIR"`.

À vérifier : les pages consultées décrivent les sauvegardes d'un hébergement Web en général, sans dire si le dossier d'un site Node.js et un dossier placé à côté du code en font partie.

## 12. Basculer coachelo.ch

Une fois l'adresse de test validée par Élodie, et dans une étape séparée :

1. Lisez `README.md` : il cite encore `elodieduhayon.ch` comme adresse publique. Confirmez le domaine définitif avant de commencer.
2. Ajoutez `coachelo.ch` (et `www.coachelo.ch`) au site comme domaine lié, bouton Ajouter un domaine ([FAQ 1946]). Si le domaine n'est pas géré chez Infomaniak, son enregistrement A doit pointer vers Infomaniak, et il ne doit pas être déjà lié à un autre site, sinon il faut d'abord l'en détacher ([FAQ 1946]).
3. Mettez à jour le certificat SSL pour couvrir les nouveaux noms, puis, menu ⋮ du domaine, Définir comme domaine principal ([FAQ 2070], [FAQ 2160]). Le certificat valide est une condition pour que l'option apparaisse ([FAQ 2070]).
4. Changez `SITE_URL` dans `.env` pour `https://coachelo.ch` (ou la variante avec `www` retenue comme principale), puis redémarrez l'application. Sans ce changement, les formulaires sont refusés et les liens des e-mails pointent vers l'adresse de test.
5. Relancez les vérifications de l'étape 9 sur la nouvelle adresse.
6. Le site actuel de `coachelo.ch` (s'il est servi par un autre site ou hébergement) cesse d'être servi au moment du changement : prévenez Élodie et gardez-en une sauvegarde.

## 13. Inconnues à lever

Points que la documentation consultée ne tranche pas, à vérifier avec le propriétaire ou l'assistance d'Infomaniak :

1. L'hébergement possédé (étape 1), les versions de Node proposées et le prix d'un site Node.js supplémentaire s'il en faut un.
2. Le domaine définitif (`coachelo.ch` ou `elodieduhayon.ch`), le registraire qui le gère et le site qu'il sert aujourd'hui.
3. Les ressources d'un site Node.js mutualisé (mémoire, processus) : aucune page consultée ne les chiffre. `next build` en demande beaucoup, c'est le premier risque d'échec.
4. Si le build du Manager voit le fichier `.env` et a accès au réseau pendant `npm ci` (moteurs Prisma).
5. Si un redéploiement depuis Git par le Manager conserve `.env` et les fichiers non suivis.
6. Le chemin absolu du site et la place du dossier `coachelo-data`, et s'ils entrent dans les sauvegardes quotidiennes.
7. La version du serveur MySQL (affichée à l'écran de la base) et si l'hébergement autorise `prisma db push` par SSH.
8. Si `mysqldump` et `openssl` sont présents dans la console SSH.
9. La façon dont le mandataire d'Infomaniak transmet `x-forwarded-for`, qui sert de clé aux limites de fréquence (`specs/07 §4.1`). Si ce n'est pas l'adresse de la visiteuse, toutes les visiteuses partagent le même compteur.
10. Le dépôt Git d'où déployer (hébergeur, accès en lecture pour Infomaniak).

## Sources

Pages de la documentation officielle d'Infomaniak, consultées le 28 décembre 2026 :

- [FAQ 2537] Créer un site Node.js : https://www.infomaniak.com/fr/support/faq/2537/hebergement-web-creer-un-site-nodejs-pour-deployer-une-application
- [FAQ 2535] Modifier la configuration d'un site Node.js : https://www.infomaniak.com/fr/support/faq/2535/change-the-configuration-of-a-nodejs-site
- [FAQ 2534] Mettre à jour la version de Node.js d'un site : https://faq.infomaniak.com/2534
- [FAQ 2536] Résoudre un problème de site Node.js : https://www.infomaniak.com/en/support/faq/2536/troubleshooting-a-nodejs-website-issue
- [FAQ 2612] Installer n8n sur un site Node.js : https://www.infomaniak.com/fr/support/faq/2612/hebergement-web-nodejs-installer-et-mettre-a-jour-n8n-pour-automatiser-des-flux-de-travail
- [FAQ 2019] Comparer les offres d'hébergement Web : https://infomaniak.com/fr/support/faq/2019/decouvrir-les-offres-dhebergements-web-infomaniak
- [FAQ 1981] Créer une base MySQL et gérer les utilisateurs : https://www.infomaniak.com/fr/support/faq/1981/mysql-creer-une-base-de-donnees-gerer-les-utilisateurs
- [FAQ 2179] Accéder à phpMyAdmin : https://www.infomaniak.com/fr/support/faq/2179/hebergement-web-acceder-a-phpmyadmin-pour-gerer-les-bases-de-donnees-mysql-et-mariadb
- [FAQ 1982] Gérer les comptes FTP et SSH : https://infomaniak.com/fr/support/faq/1982/gerer-les-comptes-ftp-ssh
- [FAQ 1941] Se connecter en SSH : https://faq.infomaniak.com/1941
- [FAQ 2093] Afficher le chemin absolu d'un hébergement et d'un site : https://www.infomaniak.com/en/support/faq/2093/display-the-absolute-path-of-a-hosting-account-and-a-website
- [FAQ 2060] Prévisualiser un site sans son nom de domaine : https://www.infomaniak.com/en/support/faq/2060/preview-a-site-regardless-of-its-domain-name
- [FAQ 1946] Ajouter un nom de domaine à un site : https://www.infomaniak.com/fr/support/faq/1946/hebergement-web-ajouter-un-nom-de-domaine-supplementaire-alias-a-un-site-existant
- [FAQ 2070] Remplacer le nom de domaine principal d'un site : https://www.infomaniak.com/fr/support/faq/2070/modifier-le-nom-de-domaine-dun-site-web
- [FAQ 2160] Remplacer un sous-domaine par le domaine principal : https://www.infomaniak.com/fr/support/faq/2160/hebergement-web-remplacer-un-sous-domaine-par-le-domaine-principal-pour-un-site
- [FAQ 250] Restaurer des données et sauvegardes : https://www.infomaniak.com/fr/support/faq/250/hebergement-web-service-mail-et-domaines-restaurer-des-donnees-et-configurer-des-sauvegardes-personnalisees
- [FAQ 1960] Restaurer une base de données : https://www.infomaniak.com/en/support/faq/1960/restore-a-specific-database
- [FAQ 1655] Restaurer des fichiers d'un hébergement : https://www.infomaniak.com/en/support/faq/1655/restore-a-hosting-account-specific-data
- [FAQ 384] Télécharger les fichiers et la base depuis le Manager : https://www.infomaniak.com/en/support/faq/384/web-hosting-download-site-files-and-database-via-manager

Côté code, `next start` lit la variable `PORT` et écoute par défaut sur `0.0.0.0` (`node_modules/next/dist/bin/next`, Next.js 16.5.3).
