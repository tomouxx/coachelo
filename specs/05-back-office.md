# Back-office

Écrans sous `/admin`, texte riche et médias. La session, la table complète des
routes et le gestionnaire commun sont dans `specs/07`. Les modèles sont dans
`specs/02 §2`, le calcul des prix dans `specs/03 §4`, les créneaux dans
`specs/04`.

Contrat commun des écrans :

```ts
// src/components/admin/api.ts
export class ApiClientError extends Error {
  status: number; code: string; fields?: Record<string, string>;
}
// Envoie du JSON, lit { error, code, fields? } en cas d'échec (specs/07 §5).
// Un 401 redirige vers /admin/login?retour=<chemin courant>.
export function apiFetch<T>(method: string, path: string, body?: unknown): Promise<T>;
```

Chaque page sous `src/app/admin/(protected)` est un Server Component qui charge
ses données par `src/lib`, puis les passe à un composant client de
`src/components/admin`. Les écritures passent toutes par `apiFetch`.

## 1. Navigation et principes d'écran

### 1.1 Barre latérale

`src/components/admin/Sidebar.tsx`, dans cet ordre :

| Entrée | Chemin | Condition |
|---|---|---|
| Tableau de bord | `/admin` | |
| Réservations | `/admin/reservations` | |
| Disponibilités | `/admin/disponibilites` | |
| Offres | `/admin/offres` | |
| Tarifs | `/admin/tarifs` | |
| Témoignages | `/admin/temoignages` | |
| Messages | `/admin/messages` | pastille du nombre de messages non traités |
| Audience | `/admin/audience` | |
| Contenu du site | `/admin/contenu` | |
| Identité | `/admin/identite` | |
| Paramètres | `/admin/parametres` | |
| Blog | `/admin/blog` | seulement si `feature.blog` vaut `true` |

Le pied de la barre affiche le nom de la session, un lien « Voir le site »
(nouvel onglet) et un bouton « Déconnexion » qui appelle
`POST /api/auth/logout` puis ouvre `/admin/login`. Sous 1024 px de large, la
barre devient un menu repliable.

### 1.2 Principes communs

| Principe | Règle vérifiable |
|---|---|
| Retour d'état | Toute action d'écriture se termine par un message dans une zone `aria-live="polite"` : « Enregistré » en cas de succès, le champ `error` de la réponse en cas de refus, « Une erreur est survenue. Rien n'a été enregistré. » pour un 500 ou une panne réseau (`US-12`). |
| Erreurs de champ | Les clés de `fields` s'affichent sous le champ concerné. Le premier champ en erreur reçoit le focus. |
| Modifications en attente | Un écran à formulaire affiche `SaveBar` dès qu'une valeur diffère de la dernière version enregistrée : texte « Modifications non enregistrées », boutons « Enregistrer » et « Annuler ». « Annuler » revient à la dernière version enregistrée, pas à celle du chargement de la page (`US-19`). |
| Sortie de page | `useUnsavedGuard` pose un `beforeunload` tant que des modifications sont en attente. |
| Confirmation | Supprimer passe par `ConfirmDialog`, jamais par `window.confirm`. |
| Vocabulaire | Aucun écran ne demande de HTML, d'identifiant technique, de centimes ni de minutes depuis minuit. Les heures se saisissent en `HH:MM`, les prix en francs. |
| Après succès | L'écran remplace son état par la réponse du serveur, sans recharger la page. |

Composants partagés dans `src/components/admin/ui/` : `SaveBar`, `StatusRegion`,
`ConfirmDialog`, `Switch`, `MoveButtons` (monter, descendre), `Field`
(libellé, aide, erreur, compteur de caractères).

### 1.3 Tableau de bord

`src/app/admin/(protected)/page.tsx` salue par `session.name` et affiche :

| Compteur | Filtres de la liste | Lien |
|---|---|---|
| Rendez-vous en attente | onglet Rendez-vous (`kind=SLOT`), `status=PENDING` | `/admin/reservations?onglet=rendez-vous&statut=PENDING` |
| Demandes en attente | onglet Demandes (`kind=REQUEST`), `status=PENDING` | `/admin/reservations?onglet=demandes&statut=PENDING` |
| Rendez-vous confirmés, 7 prochains jours | onglet Rendez-vous, `status=CONFIRMED`, période « 7 prochains jours » | `/admin/reservations?onglet=rendez-vous&statut=CONFIRMED&periode=7j` |
| Messages à traiter | `ContactMessage` avec `handled=false` | `/admin/messages?statut=a-traiter` |

Règles des compteurs :

1. Chaque compteur part des filtres que porte son lien
   (`src/components/admin/activity/dashboard.ts`), les convertit comme la page
   qu'il ouvre (`toBookingFilters`, `messageFiltersFromParams`) et compte avec
   la clause de la liste : `bookingsWhere` et `messagesWhere` de
   `src/lib/admin/activity.ts`, qu'utilisent aussi `listBookings` et
   `listMessages`. Le compteur vaut donc le nombre de lignes de la liste, à la
   borne de 200 lignes près.
2. `/admin/messages?statut=a-traiter` n'affiche que les messages à traiter,
   avec un lien « Voir tous les messages ». Sans paramètre, l'écran les
   affiche tous (5.3).

Raccourcis : « Modifier mes tarifs » (`/admin/tarifs`), « Modifier mes textes »
(`/admin/contenu`), « Changer mon logo » (`/admin/identite`), « Voir le site ».
Dessous, les huit dernières réservations (date de création, cliente, offre et
formule, statut). Aucun compteur d'articles hors blog actif (`US-23`, `US-38`).

## 2. Connexion, compte et mot de passe

La mécanique (jeton, cookie, limite de tentatives) est dans `specs/07 §2`.

| Écran | Fichier | Contenu |
|---|---|---|
| Connexion | `src/app/admin/login/page.tsx` | champs e-mail et mot de passe, bouton « Se connecter ». Une session valide redirige vers `/admin`. |
| Mon compte | onglet de `/admin/parametres` | nom et e-mail en lecture, formulaire « Changer mon mot de passe » |
| Comptes | onglet de `/admin/parametres` | liste des comptes, ajout, suppression |

Règles de l'écran de connexion :

1. Envoi par `POST /api/auth/login`. Succès : navigation vers le paramètre
   `retour` s'il commence par `/admin` et ne contient ni `//` ni `\`, sinon
   vers `/admin`.
2. `InvalidCredentials` : message « E-mail ou mot de passe incorrect. » sans
   préciser lequel. `AccountLocked` : message « Trop de tentatives. Réessaie
   dans 15 minutes. »
3. Le champ mot de passe se vide après un échec. L'e-mail reste.

Changement de mot de passe : champs « Mot de passe actuel », « Nouveau mot de
passe » (compteur, 12 caractères au moins) et « Confirmation », comparés côté
client. Envoi par `POST /api/admin/account/password`. Succès : message
« Mot de passe changé », champs vidés. Les autres sessions du compte sont
fermées par la mécanique de `specs/07 §2.2`.

Comptes : le script d'initialisation ne crée qu'un compte (`specs/02 §6`). Le
second se crée ici, par `POST /api/admin/users` (`email`, `name`, `password` de
12 caractères au moins). `DELETE /api/admin/users/[id]` refuse de supprimer le
compte de la session et le dernier compte (`LastAccount`). L'écran ne propose
ni rôle ni réinitialisation par e-mail (`US-37`).

## 3. Écran Offres

`/admin/offres` gère la structure du catalogue : quatre familles fixes, leurs
offres, leurs formules. Les prix se corrigent plus vite dans l'écran Tarifs
(section 4), mais restent modifiables ici.

### 3.1 Disposition

Un panneau repliable par famille, dans l'ordre `sortOrder`. L'en-tête d'un
panneau porte le nom, le nombre d'offres visibles et l'interrupteur « Visible
sur le site ». Chaque offre est une ligne avec sa vignette, son nom, le prix de
sa formule mise en avant, `MoveButtons`, « Modifier » et « Masquer » ou
« Afficher ». « Modifier » ouvre un panneau latéral à deux onglets : « Offre »
et « Formules ».

### 3.2 Champs

| Objet | Champ affiché | Colonne | Contrôle | Validation |
|---|---|---|---|---|
| Famille | Nom | `name` | texte | 1 à 60 |
| Famille | Phrase d'accroche | `tagline` | texte long | 0 à 300 |
| Famille | Couleur | `accent` | trois pastilles | `FamilyAccent` |
| Famille | Photo | `imageId` | `MediaPicker` | média existant ou vide |
| Famille | Prix d'appel | `entryFormulaId` | liste des formules visibles de la famille, ou « Aucun » | formule de la famille |
| Famille | Visible | `visible` | interrupteur | |
| Offre | Nom | `name` | texte | 1 à 80 |
| Offre | Phrase de format | `format` | texte long | 0 à 300 |
| Offre | Ce qui est inclus | `includes` | zone « un élément par ligne » | 12 lignes de 120 caractères au plus |
| Offre | Description | `description` | éditeur de texte riche (section 7) | `RichDoc` ou vide |
| Offre | Pour qui | `audience` | texte | 0 à 190 |
| Offre | Étiquette | `tag` | texte | 0 à 30 |
| Offre | Lieux | `places` | trois cases à cocher, libellés lus dans `places.*` | `Place` |
| Offre | Photo | `imageId` | `MediaPicker` | |
| Offre | Formule mise en avant | `featuredFormulaId` | liste des formules de l'offre | formule de l'offre |
| Offre | Visible | `visible` | interrupteur | |
| Formule | Libellé | `label` | texte | 1 à 120 |
| Formule | Précision | `detail` | texte | 0 à 120 |
| Formule | Tarif de lancement, tarif plein | `launchPriceCents`, `fullPriceCents` | champ en francs (4.3) | règle 4.4 |
| Formule | Paiement en plusieurs fois | `installments` | nombre | 1 à 12 |
| Formule | Unité | `unit` | texte | 0 à 40 |
| Formule | Texte à la place du prix | `priceText` | texte | 0 à 60 |
| Formule | Réservation | `bookingMode` | trois choix : « Sur créneau », « Sur demande », « Non réservable » | `BookingMode` |
| Formule | Durée du rendez-vous | `durationMin` | nombre de minutes, affiché si « Sur créneau » | 10 à 240, obligatoire en `SLOT` |
| Formule | Note interne | `adminNote` | texte long | 0 à 500 |
| Formule | Visible | `visible` | interrupteur | |

`slug` et `kind` ne sont pas modifiables. Le `slug` d'une offre créée est
dérivé du nom par `slugify` (`src/lib/utils.ts`), suffixé `-2`, `-3` en cas de
collision.

### 3.3 Routes

| Action | Route | Corps |
|---|---|---|
| Modifier une famille | `PATCH /api/admin/families/[id]` | sous-ensemble des champs de famille |
| Créer une offre | `POST /api/admin/offers` | `familyId` et champs d'offre, `sortOrder` = dernier rang + 1 |
| Modifier, supprimer une offre | `PATCH`, `DELETE /api/admin/offers/[id]` | |
| Créer une formule | `POST /api/admin/formulas` | `offerId` et champs de formule |
| Modifier, supprimer une formule | `PATCH`, `DELETE /api/admin/formulas/[id]` | |
| Monter, descendre | `POST /api/admin/catalog/reorder` | `{ kind: "family" \| "offer" \| "formula" \| "testimonial", id, direction: "up" \| "down" }` |

Algorithme de `reorder` :

1. Charger l'élément. Absent : `NotFound`.
2. Charger ses voisins de même parent (famille pour une offre, offre pour une
   formule, tous pour une famille ou un témoignage), triés par `sortOrder`
   puis `id`.
3. Échanger l'élément avec son voisin dans la direction demandée. En bout de
   liste, ne rien changer et répondre 200.
4. Réécrire `sortOrder` de 0 à n-1 pour toute la liste, dans une transaction.
5. Répondre avec la liste des `{ id, sortOrder }`.

Règles de suppression (`US-12`) :

1. `DELETE` d'une formule référencée par au moins un `Booking.formulaId`, ou
   d'une offre dont une formule l'est : `CatalogItemInUse`. L'écran propose
   alors « Masquer » dans le même dialogue.
2. Sinon la suppression est définitive, après `ConfirmDialog`.
3. Supprimer une formule qui était `featuredFormulaId` ou `entryFormulaId`
   laisse la référence orpheline, lue comme absente (`specs/02 §2`).
4. Une famille ne se crée pas et ne se supprime pas. Elle se masque.

## 4. Écran Tarifs

`/admin/tarifs` répond à `US-43` et `US-44` : tous les prix dans un seul
tableau, un seul enregistrement.

### 4.1 Disposition

En tête, le champ « Fin des tarifs de lancement » (type date, réglage
`pricing.launchUntil`) et la phrase calculée « Tarif plein à partir du
<lendemain> ». Dessous, un tableau unique, groupé par famille puis par offre
(lignes de groupe non modifiables), dans l'ordre `sortOrder`. Les formules
masquées restent listées, en gris.

| Colonne | Champ | Édition en place |
|---|---|---|
| Formule | `label` | texte |
| Tarif de lancement | `launchPriceCents` | champ en francs |
| Tarif plein | `fullPriceCents` | champ en francs |
| Mensualités | `installments` | nombre |
| Unité | `unit` | texte |
| Texte à la place du prix | `priceText` | texte |
| Visible | `visible` | interrupteur |
| Note interne | `adminNote` | texte, icône quand elle est remplie |
| Historique | | bouton qui ouvre 4.6 |

### 4.2 Comportement

1. Un clic ou la touche Entrée sur une cellule la rend modifiable. Tab passe
   à la cellule suivante.
2. Une ligne dont une valeur diffère de la version enregistrée porte un
   repère « modifié », et `SaveBar` affiche le nombre de lignes concernées.
3. « Enregistrer » envoie en une requête toutes les lignes modifiées et la
   date si elle a changé. « Annuler » restaure la version enregistrée.
4. En cas de refus, aucune ligne n'est enregistrée. Les cellules fautives
   sont marquées à partir de `fields`, dont les clés suivent la forme
   `rows.<id>.<champ>`.
5. L'aperçu (4.5) suit les valeurs en cours de saisie.

### 4.3 Saisie d'un prix

```ts
// src/lib/catalog/pricing.ts
// "" → null. "1200", "1 200", "1'200", "1200.50", "1200,5", "1200 CHF" → centimes.
// Tout autre texte, un montant négatif ou supérieur à 100 000 CHF : PriceInvalid.
export function parsePriceInput(text: string): number | null;
```

Algorithme :

1. Retirer les espaces (y compris insécables), les apostrophes et un suffixe
   `CHF` insensible à la casse.
2. Chaîne vide : `null`.
3. Remplacer la virgule par un point. Le résultat doit suivre
   `^\d{1,6}(\.\d{1,2})?$`, sinon `PriceInvalid`.
4. Renvoyer `Math.round(Number(x) * 100)`.

L'affichage d'un prix dans une cellule passe par `formatPrice`
(`specs/03 §4`).

### 4.4 Enregistrement

`PUT /api/admin/prices` :

```ts
const priceRow = z.object({
  id: z.string(),
  updatedAt: z.string(),                       // valeur reçue au chargement
  label: z.string().trim().min(1).max(120),
  launchPriceCents: z.number().int().min(0).max(10_000_000).nullable(),
  fullPriceCents: z.number().int().min(0).max(10_000_000).nullable(),
  installments: z.number().int().min(1).max(12),
  unit: z.string().trim().max(40),
  priceText: z.string().trim().max(60),
  visible: z.boolean(),
  adminNote: z.string().max(500),
});
export const pricesInput = z.object({
  launchUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  rows: z.array(priceRow).max(200),
});
```

Algorithme :

1. `requireAdminApi(req)`, puis `parseJson(req, pricesInput)`.
2. Charger les formules citées. Une absente : `NotFound`.
3. Pour chaque ligne, vérifier dans cet ordre et cumuler les erreurs dans
   `fields` avant de lever `PriceInvalid` :
   - un seul des deux prix renseigné : « Renseigne les deux tarifs, ou
     aucun. »
   - les deux prix nuls, `priceText` vide et `visible` vrai : « Indique un
     prix ou un texte à afficher. »
   - `installments` supérieur à 1 alors que les prix sont nuls :
     « Les mensualités demandent un prix. »
4. Une ligne dont `updatedAt` diffère de la valeur en base : `StaleData`.
5. Dans une seule transaction :
   - Si `launchUntil` est présent, appeler `setSettings({
     "pricing.launchUntil": … }, session.email, tx)`.
   - Pour chaque ligne dont `launchPriceCents` ou `fullPriceCents` change,
     créer une ligne `PriceHistory` avec les prix d'avant la modification et
     `changedBy = session.email`.
   - Mettre à jour la formule.
6. Répondre `{ launchUntil, rows: [{ id, updatedAt, … }] }` avec l'état
   enregistré.

`setSettings` reçoit ici un troisième argument facultatif, le client de
transaction, pour que la date et les prix soient enregistrés ensemble. Sans
cet argument, son comportement est celui de `specs/02 §4.1`.

### 4.5 Aperçu des deux périodes

Un panneau « Aperçu sur le site » rend les cartes d'offre publiques
(`OfferCard`, `specs/03`) à partir des valeurs en cours de saisie, avec deux
boutons : « Jusqu'au <date> » et « À partir du <lendemain> ». Le tarif
affiché vient de `currentPrice` appelé avec un jour de chaque période. Une
formule masquée n'y figure pas. `OfferCard` ne lit aucune donnée par lui-même,
ce qui permet de le rendre dans le back-office.

### 4.6 Historique et restauration

| Route | Effet |
|---|---|
| `GET /api/admin/prices/[formulaId]/history` | les 20 dernières lignes de `PriceHistory`, de la plus récente à la plus ancienne : `{ id, launchPriceCents, fullPriceCents, changedAt, changedBy }` |
| `POST /api/admin/prices/[formulaId]/restore` avec `{ historyId }` | écrit dans `PriceHistory` les prix actuels, puis applique à la formule les prix de la ligne citée, dans une transaction |

Le panneau d'historique liste « <tarif de lancement> · <tarif plein>, remplacé
le <date> par <nom> » et un bouton « Rétablir ». Une restauration est donc
elle-même annulable. Tant que des modifications sont en attente, l'écran
désactive « Rétablir » et affiche « Enregistre ou annule tes modifications
avant de rétablir un prix. », sans appeler le serveur.

## 5. Réservations, disponibilités, messages, témoignages

### 5.1 Réservations

`/admin/reservations` liste les `Booking` en deux onglets, « Rendez-vous »
(`kind=SLOT`, triés par `startsAt`) et « Demandes » (`kind=REQUEST`, triées par
`createdAt` décroissant), avec un filtre de statut et un filtre de période. Le
détail affiche les coordonnées, l'objectif, le message, l'offre, la formule,
le prix retenu et son palier (`priceTier`), plus un champ « Notes ».

| Action | Route | Effet |
|---|---|---|
| Changer le statut, les notes | `PATCH /api/admin/bookings/[id]` avec `{ status?, notes? }` | transitions et e-mails de `specs/04` |
| Supprimer | `DELETE /api/admin/bookings/[id]` | supprime la réservation et ses `BookingBucket` |
| Recharger | `GET /api/admin/bookings?statut=&kind=&du=&au=` | 200 réservations au plus |

Passer une réservation `SLOT` à `CANCELLED` ou `NO_SHOW` supprime ses
`BookingBucket` dans la même transaction et libère le créneau. La repasser à
`PENDING` ou `CONFIRMED` les réinsère et peut lever `SlotTaken`
(`specs/04 §4`). Les libellés affichés : En attente, Confirmée, Annulée,
Effectuée, Absente.

### 5.2 Disponibilités

`/admin/disponibilites` affiche sept colonnes, du lundi (`weekday=1`) au
dimanche (`weekday=7`), chacune avec ses plages et un bouton « Ajouter une
plage ». Plusieurs plages par jour sont permises (`US-32`).

| Action | Route | Validation |
|---|---|---|
| Créer une plage | `POST /api/admin/availability-rules` | heures en `HH:MM` converties en minutes, multiples de 15, `0 <= startMin < endMin <= 1440` |
| Modifier, activer, supprimer | `PATCH`, `DELETE /api/admin/availability-rules/[id]` | idem |
| Créer une exception | `POST /api/admin/availability-exceptions` | `day` en `YYYY-MM-DD` non passé, soit `allDayOff`, soit une plage valide, `note` de 190 caractères au plus |
| Supprimer une exception | `DELETE /api/admin/availability-exceptions/[id]` | |

Une plage qui chevauche une autre plage active du même jour est refusée
(`ValidationFailed`, champ `startMin`, « Cette plage en chevauche une
autre. »). Le jour d'une exception est saisi par un champ date et transmis tel
quel, sans passer par un objet `Date`. L'effet des règles et des exceptions
sur les créneaux est défini dans `specs/04`.

### 5.3 Messages

`/admin/messages` liste les `ContactMessage`, non traités d'abord puis par date
décroissante (`US-38`). Chaque message affiche le nom, l'e-mail (lien
`mailto:`), le téléphone, le sujet, le texte en clair avec ses sauts de ligne,
et la date.

| Action | Route |
|---|---|
| Marquer traité ou non traité | `PATCH /api/admin/messages/[id]` avec `{ handled }` |
| Supprimer | `DELETE /api/admin/messages/[id]` |

### 5.4 Témoignages

`/admin/temoignages` gère nom, programme (190 caractères au plus), citation
(5 à 1 200 caractères), publication et ordre. Un témoignage créé a
`published=false`. Il n'y a ni note en étoiles ni témoignage d'exemple
(`specs/02 §2`). Routes : `POST /api/admin/testimonials`, `PATCH` et `DELETE
/api/admin/testimonials/[id]`, ordre par `catalog/reorder`.

### 5.5 Audience

Ajouté le 2026-12-29 à la demande du propriétaire (« ajoute une mesure
d'audience dans le backoffice »). `/admin/audience` lit les compteurs
`AudienceDay` (`specs/07 §7.1`) sur 7, 30 ou 90 jours (`?periode=`, 30 par
défaut), et les compare à la période précédente de même durée.

| Bloc | Contenu |
|---|---|
| Quatre chiffres | visites, pages vues, réservations reçues, messages reçus. Les deux derniers sont comptés dans `Booking` et `ContactMessage`, donc exacts même pour une visite non mesurée. L'écart en pourcentage des visites et des pages vues n'apparaît que si la période précédente a été mesurée en entier |
| Visites par jour | colonnes (`DailyChart`), une par jour, jours sans visite compris. Détail au survol et aux flèches du clavier, et tableau repliable des mêmes chiffres |
| D'où viennent les visites | par provenance : visites, part, réservations et messages des visites mesurées |
| Campagnes | par `utm_campaign`, affiché s'il en existe une sur la période |
| Pages les plus vues | dix pages au plus, avec leur part |
| Appareils | téléphone et tablette, ordinateur, en part des visites |
| Suivre une publicité ou un lien | `TrackingLink` compose une adresse `?utm_source=…&utm_medium=pub&utm_campaign=…` vers une page publique, à copier |

Sans aucune visite comptée, l'écran l'explique et garde le bloc du lien de
suivi. Aucune route d'API propre : la page lit la base côté serveur.

## 6. Contenu du site, identité, paramètres

Les trois écrans éditent des réglages du registre (`specs/02 §4`) par
`PUT /api/admin/settings` avec `{ values: Record<string, string> }`, qui
appelle `setSettings`. L'écran n'envoie que les clés modifiées.
`GET /api/admin/settings` renvoie `{ defs, values }`.

| Type du registre | Contrôle |
|---|---|
| `text` | champ d'une ligne, compteur si `maxLength` |
| `longtext` | zone de texte, compteur si `maxLength` |
| `richtext` | éditeur de la section 7 |
| `image` | `MediaPicker` (section 8) |
| `boolean` | `Switch` |
| `date` | champ date |
| `list` | zone « un élément par ligne » |
| `faq` | liste de paires question et réponse, avec ajouter, retirer, monter, descendre |

Chaque champ porte son `label`, son `help` et un bouton « Texte par défaut »
qui remplit le champ avec la valeur `default` du registre. La valeur n'est
enregistrée qu'avec « Enregistrer ».

| Écran | Groupes du registre | Particularités |
|---|---|---|
| Contenu du site (`/admin/contenu`) | tous sauf Identité, Tarifs et Rubriques, un onglet par groupe | l'onglet actif est dans l'URL (`?onglet=`) |
| Identité (`/admin/identite`) | Identité | logo, intitulé, ligne de certification, lieux, coordonnées, aperçu |
| Paramètres (`/admin/parametres`) | Rubriques | plus les onglets Mon compte et Comptes (section 2) |

Identité (`US-02`, `US-03`, `US-06`, `US-08`, `US-22`) :

1. Logo : `MediaPicker` en mode logo (8.1), aperçu sur une tuile claire et
   sur une tuile sombre, bouton « Retirer le logo ». Aide : « Sans logo
   téléversé, le monogramme et ton nom s'affichent. »
2. `brand.title` est obligatoire sur cet écran : une valeur vide est refusée
   avant l'envoi avec « L'intitulé ne peut pas être vide. »
3. Un panneau « Aperçu de l'en-tête » rend `HeaderView`, la partie d'affichage
   de `Header` (`specs/06`), avec les valeurs en cours de saisie.
4. Un champ de contact vide porte l'aide « Laissé vide, ce moyen de contact
   n'apparaît pas sur le site. »

Paramètres, onglet Rubriques : trois interrupteurs, `feature.blog`,
`feature.newsletter`, `feature.testimonials`. Sous le premier, l'aide « Le
blog n'a pas été revu pour cette version du site » (`specs/07 §6`).

## 7. Texte riche

### 7.1 Schéma

```ts
// src/lib/richtext/schema.ts
const href = z.string().max(500).regex(/^(https?:\/\/|mailto:)/i);
const mark = z.discriminatedUnion("type", [
  z.object({ type: z.literal("bold") }),
  z.object({ type: z.literal("italic") }),
  z.object({ type: z.literal("link"), attrs: z.object({ href }) }),
]);
const align = z.enum(["left", "center", "justify"]).nullish();
const text = z.object({
  type: z.literal("text"),
  text: z.string().min(1).max(5000),
  marks: z.array(mark).max(3).optional(),
});
const inline = z.union([text, z.object({ type: z.literal("hardBreak") })]);
const paragraph = z.object({
  type: z.literal("paragraph"),
  attrs: z.object({ textAlign: align }).optional(),
  content: z.array(inline).optional(),
});
const heading = z.object({
  type: z.literal("heading"),
  attrs: z.object({ level: z.literal(3), textAlign: align }),
  content: z.array(inline).optional(),
});
// listItem contient des paragraphes et des listes imbriquées (z.lazy).
// bulletList et orderedList contiennent des listItem.
export const richDocSchema = z.object({
  type: z.literal("doc"),
  content: z.array(z.union([paragraph, heading, bulletList, orderedList])).max(200),
});
export type RichDoc = z.infer<typeof richDocSchema>;
export const faqSchema = z
  .array(z.object({ q: z.string().trim().min(1).max(200), a: z.string().trim().min(1).max(1200) }))
  .max(20);

export function parseRichText(raw: string): RichDoc | null;   // "" → null
export function parseFaq(raw: string): { q: string; a: string }[];
export function plainText(doc: RichDoc): string;
```

Règles :

1. `parseRichText` fait `JSON.parse` puis `richDocSchema.parse`. Les clés
   inconnues sont retirées par zod. Un type de nœud ou de marque hors liste,
   un `href` hors `http`, `https` ou `mailto`, un JSON invalide ou un document
   de plus de 60 000 caractères : `InvalidSettingValue`.
2. La valeur stockée est le document nettoyé, resérialisé par
   `JSON.stringify`, jamais la chaîne reçue.
3. Un document sans texte (`plainText` vide) est stocké comme chaîne vide.
4. Les mêmes fonctions valident `Offer.description`.

### 7.2 Éditeur

`src/components/admin/RichTextEditor.tsx`, composant client, reçoit et émet
une chaîne JSON.

| Réglage TipTap | Valeur |
|---|---|
| `StarterKit` | `heading: { levels: [3] }`, et `blockquote`, `code`, `codeBlock`, `horizontalRule`, `strike` désactivés |
| `Link` | `openOnClick: false`, `autolink: true`, `protocols: ["http", "https", "mailto"]` |
| `TextAlign` | `types: ["heading", "paragraph"]`, `alignments: ["left", "center", "justify"]` |
| `useEditor` | `immediatelyRender: false`, pour un rendu serveur sans écart d'hydratation |

Barre d'outils, chaque bouton avec un libellé accessible et l'état
`aria-pressed` : Gras, Italique, Titre, Liste à puces, Liste numérotée,
Aligner à gauche, Centrer, Justifier, Lien, Annuler, Rétablir. « Lien » ouvre
un champ d'adresse dans la page. Sous l'éditeur, un aperçu rend le document
par `RichText` (7.3), avec la mise en forme du site (`US-19`, `US-20`).

### 7.3 Rendu

```tsx
// src/lib/richtext/render.tsx (sans "use client")
export function RichText(props: { raw: string; className?: string }): ReactElement | null;
```

Algorithme :

1. `raw` vide : renvoyer `null`.
2. Valider avec `richDocSchema.safeParse(JSON.parse(raw))`. Échec : renvoyer
   `null` et journaliser `richtext: document ignoré` sans le contenu.
3. Parcourir les nœuds selon la table ci-dessous. Un type absent de la table
   ne rend rien.

| Nœud ou marque | Élément | Détail |
|---|---|---|
| `paragraph` | `<p>` | `textAlign=center` : classe `text-center`. `justify` : classe `rt-justify`. |
| `heading` | `<h3>` | mêmes classes d'alignement |
| `bulletList`, `orderedList`, `listItem` | `<ul>`, `<ol>`, `<li>` | |
| `text` | texte React | jamais de HTML interprété |
| `hardBreak` | `<br />` | |
| `bold`, `italic` | `<strong>`, `<em>` | |
| `link` | `<a href>` | `rel="noopener noreferrer"`, et `target="_blank"` sauf `mailto:` |

`rt-justify` est définie dans `globals.css` : `text-align: justify` et
`hyphens: auto` à partir de 768 px de large, alignement à gauche en dessous
(`specs/00 §7`). Le fichier ne contient aucun `dangerouslySetInnerHTML`.

## 8. Médias

### 8.1 Redimensionnement dans le navigateur

```ts
// src/components/admin/media/resize.ts
export interface ResizeOptions { maxWidth: number; keepAlpha: boolean; maxBytes: number }
export function resizeImage(file: File, o: ResizeOptions):
  Promise<{ blob: Blob; width: number; height: number }>;
```

| Mode du `MediaPicker` | `maxWidth` | `keepAlpha` | `maxBytes` |
|---|---|---|---|
| photo | 2400 | `false` | 4 Mo |
| logo | 600 | `true` | 1 Mo |

Algorithme :

1. Décoder avec `createImageBitmap(file, { imageOrientation: "from-image" })`.
   Échec : « Ce fichier n'est pas une image lisible. »
2. Calculer `scale = min(1, maxWidth / largeur)` et dessiner sur un canvas de
   la taille réduite.
3. Exporter par `canvas.toBlob(cb, "image/webp", 0.82)`.
4. Si le résultat est nul ou n'est pas de type `image/webp`, exporter en
   `image/png` quand `keepAlpha` est vrai, sinon en `image/jpeg` qualité 0.85.
5. Résultat plus lourd que `maxBytes` : « Image trop lourde après réduction. »

Le champ de fichier accepte `image/jpeg,image/png,image/webp`. `MediaPicker`
(`src/components/admin/media/MediaPicker.tsx`) propose « Téléverser » et
« Choisir dans mes photos » (liste de `GET /api/admin/media`), affiche
l'aperçu et le champ « Description de l'image » (`alt`, 190 caractères au
plus, `US-21`).

### 8.2 Reconnaissance du fichier

```ts
// src/lib/media/sniff.ts
export interface Sniffed { mime: "image/png" | "image/jpeg" | "image/webp";
  ext: "png" | "jpg" | "webp"; width: number; height: number }
export function sniffImage(bytes: Uint8Array): Sniffed | null;
```

| Format | Signature | Dimensions |
|---|---|---|
| PNG | octets 0 à 7 : `89 50 4E 47 0D 0A 1A 0A` | largeur et hauteur en entiers 32 bits gros-boutistes aux octets 16 et 20 (bloc `IHDR`) |
| JPEG | octets 0 à 2 : `FF D8 FF` | premier segment `SOF` (`FF C0` à `FF CF`, hors `C4`, `C8`, `CC`) : hauteur puis largeur en 16 bits, 5 octets après le marqueur |
| WebP | octets 0 à 3 `RIFF` et 8 à 11 `WEBP` | bloc `VP8X` : 24 bits petits-boutistes plus 1 aux octets 24 et 27. Bloc `VP8L` : 14 bits plus 1 à partir de l'octet 21. Bloc `VP8 ` : 14 bits aux octets 26 et 28. |

Tout autre contenu renvoie `null`, y compris SVG, GIF, HEIC et un fichier dont
la signature est bonne mais dont les dimensions sont illisibles, nulles ou
supérieures à 8000 pixels. Le type annoncé par le navigateur et le nom du
fichier ne sont jamais lus (`US-36`).

### 8.3 Téléversement

`POST /api/admin/media`, corps `multipart/form-data` : `file`, `alt`
facultatif.

1. `requireAdminApi(req)`.
2. En-tête `content-length` supérieur à 4 500 000 : `MediaTooLarge`, sans
   lire le corps.
3. `file` absent ou qui n'est pas un fichier : `ValidationFailed`. Taille
   supérieure à 4 Mo (4 194 304 octets) : `MediaTooLarge`.
4. `sniffImage(octets)`. `null` : `UnsupportedMedia`.
5. `id` = 12 octets aléatoires en hexadécimal. `storedName` = `<id>.<ext>`,
   l'extension venant de `sniffImage`.
6. Créer `UPLOAD_DIR` si besoin, écrire `<storedName>.tmp`, puis renommer.
7. Créer la ligne `MediaFile` avec `id`, `storedName`, `mime`, `size`,
   `width`, `height`, `alt`, `createdBy = session.email`. Si la base refuse,
   supprimer le fichier.
8. Répondre 201 : `{ id, url: "/media/<id>", mime, width, height, size, alt }`.

`src/lib/media/store.ts` expose `saveUpload`, `readMedia`, `deleteMedia`,
`findMediaUsage` et `mediaUrl(id)`, qui renvoie `/media/<id>` ou `null` pour
un identifiant vide.

### 8.4 Service d'un fichier

`GET /media/[id]`, public :

1. `id` hors `^[a-f0-9]{24}$` : 404.
2. `MediaFile` absent : 404. `storedName` hors
   `^[a-f0-9]{24}\.(png|jpg|webp)$` : 404.
3. Lire `path.join(UPLOAD_DIR, storedName)`. Fichier absent : 404.
4. Répondre 200 avec `Content-Type` = `mime`, `Content-Length`,
   `Cache-Control: public, max-age=31536000, immutable`,
   `X-Content-Type-Options: nosniff` et `Content-Disposition: inline`.

Un fichier n'est jamais remplacé : changer une photo crée un nouveau média,
ce qui rend le cache immuable sûr.

### 8.5 Liste, description, suppression

| Route | Effet |
|---|---|
| `GET /api/admin/media` | médias du plus récent au plus ancien |
| `PATCH /api/admin/media/[id]` avec `{ alt }` | modifie la description |
| `DELETE /api/admin/media/[id]` | supprime la ligne puis le fichier |

`findMediaUsage(id)` cherche l'identifiant dans `OfferFamily.imageId`,
`Offer.imageId` et dans les lignes de `Setting` dont la clé est de type
`image` au registre. S'il est trouvé, `DELETE` lève `MediaInUse` avec la liste
des emplacements dans le message.

## 9. Erreurs

Classes de `src/lib/http/errors.ts`. La table de toute la suite est dans
`specs/07 §5.3`.

| Classe | Composant | Code | Message type |
|---|---|---|---|
| `PriceInvalid` | `PUT /api/admin/prices`, formules, `parsePriceInput` | 400 | « Certains prix sont invalides. » et le détail dans `fields` |
| `StaleData` | `PUT /api/admin/prices` | 409 | « Ces tarifs ont été modifiés ailleurs. Recharge la page. » |
| `CatalogItemInUse` | suppression d'offre ou de formule | 409 | « Des réservations utilisent cet élément. Masque-le plutôt que de le supprimer. » |
| `UnknownSetting` | `setSettings` | 400 | « Réglage inconnu : {key}. » |
| `InvalidSettingValue` | `setSettings`, `parseRichText`, `parseFaq` | 400 | « Valeur invalide pour {label}. » |
| `UnsupportedMedia` | `POST /api/admin/media` | 415 | « Format non pris en charge. Utilise une image JPG, PNG ou WebP. » |
| `MediaTooLarge` | `POST /api/admin/media` | 413 | « Image trop lourde (4 Mo au plus). » |
| `MediaInUse` | `DELETE /api/admin/media/[id]` | 409 | « Cette image est encore utilisée : {emplacements}. » |
| `LastAccount` | `DELETE /api/admin/users/[id]` | 409 | « Ce compte ne peut pas être supprimé. » |
| `WeakPassword` | comptes, mot de passe | 400 | « Le mot de passe doit compter 12 caractères au moins. » |
| `NotFound` | toute route par identifiant | 404 | « Élément introuvable. » |
| `ValidationFailed` | toute entrée | 400 | « Certains champs sont invalides. » |

## 10. Tests

| Fichier | Cas |
|---|---|
| `tests/unit/price-input.test.ts` | `"" → null`, `"1200" → 120000`, `"1 200" → 120000`, `"1'200.50" → 120050`, `"22,5" → 2250`, `"1200 CHF" → 120000`, `"abc"`, `"-5"` et `"1200.555"` lèvent `PriceInvalid` |
| `tests/unit/richtext-schema.test.ts` | document valide conservé, nœud `image` refusé, lien `javascript:` refusé, clés inconnues retirées, document sans texte rendu vide, FAQ de 21 entrées refusée |
| `tests/unit/richtext-render.test.ts` | `renderToStaticMarkup` : paragraphe justifié porte `rt-justify`, lien `https` porte `rel` et `target`, texte `<script>` rendu échappé, JSON invalide rend une chaîne vide |
| `tests/unit/media-sniff.test.ts` | PNG, JPEG et WebP (`VP8X`, `VP8L`, `VP8 `) générés dans `tests/helpers/images.ts` reconnus avec leurs dimensions, SVG, GIF et fichier tronqué refusés |
| `tests/integration/admin-prices.test.ts` | deux lignes valides enregistrées et une ligne `PriceHistory` par prix changé, une ligne invalide parmi trois n'enregistre rien, `updatedAt` périmé lève `StaleData`, la date et les prix sont écrits ensemble, restauration puis restauration inverse |
| `tests/integration/admin-catalog.test.ts` | création d'offre avec `slug` dédoublonné, `reorder` en bout de liste sans effet, suppression d'une formule réservée refusée, `SLOT` sans durée refusé |
| `tests/integration/admin-settings.test.ts` | clé inconnue refusée, valeur vide conservée comme valeur, `brand.title` de 61 caractères refusé, écriture tout ou rien |
| `tests/integration/admin-media.test.ts` | téléversement d'un PNG puis `GET /media/[id]` avec les en-têtes de 8.4, fichier texte nommé `photo.png` refusé, identifiant `../x` renvoie 404, suppression d'un logo utilisé refusée |
| `tests/integration/admin-messages.test.ts` | compteur du tableau de bord, bascule `handled`, suppression |

Les tests d'intégration appellent les gestionnaires importés, avec les aides
de `specs/07 §8`. `UPLOAD_DIR` pointe vers un dossier temporaire par test.

## 11. Ce qu'un implémenteur doit garder en tête

- Un écran n'écrit jamais en base lui-même. Il appelle une route sous
  `/api/admin`, qui commence par `requireAdminApi(req)`.
- Les prix circulent en centimes entiers dans l'API. La conversion depuis les
  francs ne se fait que dans `parsePriceInput`, l'affichage que dans
  `formatPrice`.
- `PUT /api/admin/prices` est tout ou rien. Aucune ligne n'est écrite si une
  seule est refusée.
- `PriceHistory` garde les prix d'avant la modification, pas les nouveaux.
- `adminNote` n'apparaît que dans le back-office.
- Une colonne `String` sans `@db.Text` est un `VARCHAR(191)` en MySQL. Les
  schémas zod plafonnent ces champs à 190 caractères.
- `RichText` ne reçoit que du JSON validé et ne contient aucun
  `dangerouslySetInnerHTML`. Un nœud inconnu ne rend rien.
- Le serveur ne lit ni le nom ni le type annoncé d'un fichier téléversé.
  L'extension vient de `sniffImage`.
- Un média n'est jamais remplacé en place. Un nouveau fichier a un nouvel
  identifiant.
- `eslint-config-next` 16 refuse `setState` dans un effet de montage. Les
  écrans dérivent leur état des propriétés reçues du serveur.
- « Annuler » restaure la dernière version enregistrée, que l'écran garde en
  mémoire après chaque succès.
