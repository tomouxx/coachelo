# API, sécurité et erreurs

## 1. Objet

Ce document fixe la session et le contrôle d'accès, la table de toutes les
routes HTTP, la limite de fréquence, le gestionnaire commun et la table des
erreurs de toute la suite. Le détail fonctionnel de chaque route est dans le
document cité par la table de la section 3. Les modèles sont dans
`specs/02 §2`.

Il répond aux constats critiques de l'audit : back-office ouvert sans session,
contournement du middleware (`US-30`, `US-31`), e-mails non échappés
(`US-34`), contenus masqués lisibles par l'API (`US-35`), comptes sans limite
de tentatives (`US-37`), bandeau cookies sans effet (`US-39`).

## 2. Session et contrôle d'accès

### 2.1 Contrat

```ts
// src/lib/auth/session.ts
export const SESSION_COOKIE = "coachelo_session";
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

export interface Session { userId: string; email: string; name: string }
type SessionUser = { id: string; email: string; name: string; passwordHash: string };

export function signSession(user: SessionUser, now?: Date): Promise<string>;
export function verifySession(token: string | undefined, now?: Date): Promise<Session | null>;

export function createSession(res: NextResponse, user: SessionUser): Promise<void>;
export function destroySession(res: NextResponse): void;
export function readSession(): Promise<Session | null>;          // pages, via cookies()
export function requireAdminPage(): Promise<Session>;            // redirect("/admin/login")
export function requireAdminApi(req: NextRequest): Promise<Session>; // lève Unauthorized
```

```ts
// src/lib/auth/password.ts
export const MIN_PASSWORD_LENGTH = 12;
export function hashPassword(plain: string): Promise<string>;    // bcrypt, coût 12
export function verifyPassword(plain: string, hash: string): Promise<boolean>;
export const DUMMY_HASH: string;   // hachage fixe, comparé quand l'e-mail est inconnu
```

### 2.2 Jeton

| Élément | Valeur |
|---|---|
| Algorithme | HS256, bibliothèque `jose`, clé = octets UTF-8 de `SESSION_SECRET` |
| Revendications | `sub` (identifiant du compte), `email`, `name`, `ph`, `iat`, `exp` |
| `ph` | 16 premiers caractères hexadécimaux du SHA-256 de `passwordHash` |
| Durée | 12 heures, sans renouvellement glissant |

`verifySession` appelle `jwtVerify` avec `algorithms: ["HS256"]`. Jeton
absent, signature fausse, algorithme différent ou jeton expiré : `null`, sans
exception.

`requireAdminPage` et `requireAdminApi` chargent ensuite le compte par `sub`
et recalculent `ph`. Compte supprimé ou `ph` différent : la session est
refusée. Changer un mot de passe ferme donc toutes les sessions de ce compte,
sans table de sessions.

### 2.3 Cookie

| Attribut | Valeur |
|---|---|
| Nom | `coachelo_session` |
| `httpOnly` | oui |
| `sameSite` | `lax` |
| `secure` | oui quand `NODE_ENV` vaut `production` |
| `path` | `/` |
| `maxAge` | 43 200 secondes |

`destroySession` pose le même cookie avec une valeur vide et `maxAge: 0`.

### 2.4 Garde des pages et des routes

`requireAdminApi(req)` :

1. Si la méthode n'est ni `GET` ni `HEAD`, appeler `assertSameOrigin(req)`
   (2.5).
2. Lire le cookie par `req.cookies.get(SESSION_COOKIE)`, jamais par
   `cookies()`, pour que la fonction s'appelle hors d'une requête Next.js
   dans les tests.
3. `verifySession`. `null` : `Unauthorized`.
4. Charger le compte et comparer `ph`. Écart ou absence : `Unauthorized`.
5. Renvoyer la session.

`requireAdminPage()` lit le cookie par `await cookies()`, applique les étapes
3 à 5 et appelle `redirect("/admin/login")` au lieu de lever une erreur. Il
est appelé par `src/app/admin/(protected)/layout.tsx`, seul point d'entrée
des pages du back-office (`specs/01 §2`). Toute route sous `/api/admin`
appelle `requireAdminApi(req)` en première instruction.

Le projet n'a ni `middleware.ts` ni `proxy.ts` (`specs/00 §4.4`). Aucun
contrôle d'accès ne dépend d'un filtre placé devant les pages.

### 2.5 Contrôle d'origine

```ts
// src/lib/security/origin.ts
export function assertSameOrigin(req: Request): void;   // lève ForbiddenOrigin
```

1. Calculer `expected = new URL(env.SITE_URL).origin`.
2. Lire l'en-tête `Origin`. S'il est absent, prendre l'origine de l'en-tête
   `Referer`. Les deux absents : `ForbiddenOrigin`.
3. Origine différente de `expected` : `ForbiddenOrigin`.

Il s'applique à toute route d'administration hors `GET`, ainsi qu'à
`POST /api/auth/login` et `POST /api/auth/logout`. Avec `sameSite=lax`, il
ferme la falsification de requête entre sites sans jeton dans les
formulaires.

### 2.6 Connexion

`POST /api/auth/login`, corps `{ email, password }`.

```ts
const loginInput = z.object({
  email: z.string().trim().toLowerCase().email().max(190),
  password: z.string().min(1).max(200),
});
```

1. `assertSameOrigin(req)`, puis `parseJson(req, loginInput)`.
2. `rateLimit(key("login-ip", ip), 20, 900)`.
3. `k = key("login", email, ip)`. Si `isLimited(k, 5, 900)` :
   `AccountLocked`.
4. Chercher le compte. Absent : appeler `verifyPassword(password,
   DUMMY_HASH)` pour un temps de réponse comparable, puis traiter comme un
   échec.
5. Mot de passe faux : `hit(k, 900)`, puis `InvalidCredentials`. La réponse
   est identique pour un e-mail inconnu et pour un mot de passe faux.
6. Succès : `resetLimit(k)`, `createSession(res, user)`, réponse 200
   `{ ok: true, name }`.

Cinq échecs dans une fenêtre de 15 minutes bloquent donc le couple e-mail et
adresse IP jusqu'à la fin de la fenêtre, même avec le bon mot de passe.

### 2.7 Déconnexion, mot de passe, comptes

| Route | Entrée | Algorithme |
|---|---|---|
| `POST /api/auth/logout` | aucune | `assertSameOrigin`, `destroySession`, 200 `{ ok: true }`. Aucune session n'est exigée. |
| `POST /api/admin/account/password` | `{ currentPassword, newPassword }` | `requireAdminApi`. `rateLimit(key("password", userId), 5, 900)`. `newPassword` de moins de 12 ou de plus de 200 caractères : `WeakPassword`. `currentPassword` faux : `ValidationFailed` avec `fields.currentPassword = "Mot de passe actuel incorrect."`. Sinon enregistrer `hashPassword(newPassword)` et appeler `createSession` pour la session courante. |
| `GET /api/admin/users` | | liste `{ id, email, name, createdAt }`, sans `passwordHash` |
| `POST /api/admin/users` | `{ email, name, password }` | mot de passe trop court : `WeakPassword`. E-mail déjà pris : `ValidationFailed` sur `email`. |
| `DELETE /api/admin/users/[id]` | | compte de la session ou dernier compte : `LastAccount` |

Il n'existe ni rôle ni réinitialisation par e-mail. Un mot de passe oublié
se règle par l'autre compte, qui supprime puis recrée le compte concerné.

## 3. Table des routes

### 3.1 Routes

Accès « session » signifie `requireAdminApi(req)` en première instruction.
Toutes les réponses sont du JSON, sauf `GET /media/[id]` et la désinscription.

| Méthode | Chemin | Accès | Entrée | Réponse | Détail |
|---|---|---|---|---|---|
| GET | `/api/availability` | public | jour et formule en paramètres | créneaux libres du jour | `specs/04` |
| POST | `/api/bookings` | public | réservation ou demande | 201 `{ id }` | `specs/04 §3` |
| POST | `/api/contact` | public | `contactInput` | 201 `{ ok: true }` | 3.2 |
| POST | `/api/audience` | public, même origine | `audienceInput` | 204 sans corps | 7.1 |
| POST | `/api/newsletter` | public | `{ email, website }` | 201 `{ ok: true }` | section 7 |
| GET | `/api/newsletter/unsubscribe?token=` | public | jeton | 303 vers `/?newsletter=desinscrite` | section 7 |
| POST | `/api/auth/login` | public | `loginInput` | 200 et cookie | 2.6 |
| POST | `/api/auth/logout` | public | | 200 | 2.7 |
| GET | `/media/[id]` | public | | fichier image | `specs/05 §8.4` |
| GET | `/api/admin/bookings` | session | filtres | liste | `specs/05 §5.1` |
| PATCH, DELETE | `/api/admin/bookings/[id]` | session | `{ status?, notes? }` | réservation | `specs/05 §5.1`, `specs/04 §4` |
| GET, POST | `/api/admin/availability-rules` | session | plage | règle | `specs/05 §5.2` |
| PATCH, DELETE | `/api/admin/availability-rules/[id]` | session | plage | règle | `specs/05 §5.2` |
| GET, POST | `/api/admin/availability-exceptions` | session | exception | exception | `specs/05 §5.2` |
| DELETE | `/api/admin/availability-exceptions/[id]` | session | | `{ ok: true }` | `specs/05 §5.2` |
| PATCH | `/api/admin/families/[id]` | session | champs de famille | famille | `specs/05 §3` |
| POST | `/api/admin/offers` | session | offre | 201 offre | `specs/05 §3` |
| PATCH, DELETE | `/api/admin/offers/[id]` | session | champs d'offre | offre | `specs/05 §3` |
| POST | `/api/admin/formulas` | session | formule | 201 formule | `specs/05 §3` |
| PATCH, DELETE | `/api/admin/formulas/[id]` | session | champs de formule | formule | `specs/05 §3` |
| POST | `/api/admin/catalog/reorder` | session | `{ kind, id, direction }` | ordre de la liste | `specs/05 §3.3` |
| PUT | `/api/admin/prices` | session | `pricesInput` | lignes enregistrées | `specs/05 §4.4` |
| GET | `/api/admin/prices/[formulaId]/history` | session | | 20 lignes au plus | `specs/05 §4.6` |
| POST | `/api/admin/prices/[formulaId]/restore` | session | `{ historyId }` | formule | `specs/05 §4.6` |
| GET, PUT | `/api/admin/settings` | session | `{ values }` | `{ defs, values }` | `specs/05 §6`, `specs/02 §4` |
| GET, POST | `/api/admin/media` | session | `multipart/form-data` | média | `specs/05 §8` |
| PATCH, DELETE | `/api/admin/media/[id]` | session | `{ alt }` | média | `specs/05 §8.5` |
| POST | `/api/admin/testimonials` | session | témoignage | 201 | `specs/05 §5.4` |
| PATCH, DELETE | `/api/admin/testimonials/[id]` | session | | | `specs/05 §5.4` |
| PATCH, DELETE | `/api/admin/messages/[id]` | session | `{ handled }` | message | `specs/05 §5.3` |
| POST | `/api/admin/account/password` | session | 2.7 | `{ ok: true }` | 2.7 |
| GET, POST | `/api/admin/users` | session | 2.7 | compte | 2.7 |
| DELETE | `/api/admin/users/[id]` | session | | `{ ok: true }` | 2.7 |
| GET, POST | `/api/admin/blog` | session | article | article | section 6 |
| PATCH, DELETE | `/api/admin/blog/[id]` | session | article | article | section 6 |

Règle de surface publique (`US-35`) : il n'existe aucune route `GET` publique
pour le catalogue, les témoignages, les réglages, les messages ou le blog.
Les pages publiques lisent ces données par `src/lib`, avec les filtres
`visible` et `published`. Une réponse publique ne contient jamais `adminNote`,
`notes`, `passwordHash`, une formule masquée, un témoignage non publié ou un
article en brouillon.

### 3.2 Formulaire de contact

```ts
const contactInput = z.object({
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().max(80).default(""),
  email: z.string().trim().toLowerCase().email().max(190),
  phone: z.string().trim().max(30).default(""),
  topic: z.string().trim().max(80).default(""),
  message: z.string().trim().min(5).max(3000),
  consent: z.literal(true),
  website: z.string().max(200).default(""),     // champ leurre (4.3)
});
```

1. `rateLimit(key("contact", ip), 5, 3600)`.
2. `parseJson(req, contactInput)`.
3. `website` non vide : répondre 201 `{ ok: true }` sans rien enregistrer ni
   envoyer.
4. Créer le `ContactMessage`.
5. Envoyer l'e-mail aux adresses de `ADMIN_EMAILS` avec `replyTo` = e-mail de
   la visiteuse. Chaque valeur saisie passe par `escapeHtml` (4.4). Un échec
   d'envoi est journalisé et ne change pas la réponse : le message reste
   lisible dans `/admin/messages` (`US-38`).
6. Répondre 201 `{ ok: true }`.

Le formulaire est envoyé en JSON par un composant client, qui affiche le
succès ou les erreurs de champ sans recharger la page (`specs/06`).

## 4. Limite de fréquence et protections

### 4.1 Contrat

```ts
// src/lib/security/rate-limit.ts
export function key(prefix: string, ...parts: string[]): string;
export function hit(k: string, windowSeconds: number, now?: Date): Promise<number>;
export function isLimited(k: string, max: number, windowSeconds: number, now?: Date): Promise<boolean>;
export function rateLimit(k: string, max: number, windowSeconds: number, now?: Date): Promise<void>;
export function resetLimit(k: string): Promise<void>;
export function clientIp(req: Request): string;
```

| Fonction | Algorithme |
|---|---|
| `key` | `prefix + ":" +` 32 premiers caractères hexadécimaux du SHA-256 de `parts.join("\|")`. Ni e-mail ni adresse IP ne sont stockés en clair, et la clé tient dans un `VARCHAR(191)`. |
| `hit` | 1. `windowStart` = instant arrondi au multiple inférieur de `windowSeconds`. 2. `update` avec `count: { increment: 1 }` sur `(key, windowStart)`. 3. Ligne absente : `create` avec `count = 1`. Si la création échoue sur la contrainte d'unicité, refaire l'étape 2. 4. Après une création, supprimer les lignes dont `windowStart` a plus de 24 heures. 5. Renvoyer `count`. |
| `isLimited` | lit la ligne de la fenêtre courante et renvoie `count >= max`, sans écrire |
| `rateLimit` | `hit`, puis `RateLimited` si le compteur dépasse `max`, avec l'en-tête `Retry-After` = secondes restantes dans la fenêtre |
| `resetLimit` | supprime les lignes de la clé |
| `clientIp` | première valeur de l'en-tête `x-forwarded-for`, sans espaces, 45 caractères au plus. En-tête absent : `unknown`. |

La fenêtre est fixe, pas glissante : un compteur repart de zéro au début de
la fenêtre suivante. L'incrément est une seule instruction SQL, ce qui tient
avec plusieurs processus Node (`specs/01 §3.5`).

Constat : rien dans le dépôt ne décrit le mandataire placé devant Node chez
Infomaniak. Si cet hébergement ne réécrit pas `x-forwarded-for`, une
visiteuse peut faire varier sa clé. La limite reste une protection contre les
envois en rafale ordinaires, pas contre un attaquant déterminé. Le
comportement de l'en-tête est à relever au déploiement.

### 4.2 Valeurs par route

| Route | Clé | Maximum | Fenêtre |
|---|---|---|---|
| `POST /api/bookings` | `key("booking", ip)` | 5 | 3 600 s |
| `POST /api/contact` | `key("contact", ip)` | 5 | 3 600 s |
| `POST /api/newsletter` | `key("newsletter", ip)` | 5 | 3 600 s |
| `GET /api/availability` | `key("availability", ip)` | 300 | 3 600 s |
| `POST /api/audience` | `key("audience", ip)` | 300 | 3 600 s |
| `POST /api/auth/login` | `key("login-ip", ip)` | 20 | 900 s |
| `POST /api/auth/login`, échecs seulement | `key("login", email, ip)` | 5 | 900 s |
| `POST /api/admin/account/password` | `key("password", userId)` | 5 | 900 s |

La limite s'applique avant la validation du corps, pour qu'une rafale de
requêtes invalides soit comptée elle aussi.

### 4.3 Champ leurre

Les formulaires publics (réservation, contact, newsletter) portent un champ
`website`, placé hors écran par CSS, avec `tabIndex={-1}`,
`autoComplete="off"` et `aria-hidden`. Une valeur non vide produit la réponse
de succès habituelle sans aucun effet. Le champ ne s'appelle ni `honeypot` ni
`bot`.

### 4.4 Échappement

```ts
// src/lib/security/escape.ts
export function escapeHtml(value: string): string;   // & < > " ' → entités
export function nl2br(escaped: string): string;      // \n → <br>, après échappement
```

Tout gabarit d'e-mail (`src/lib/mail/templates.ts`, `specs/04 §6`) passe
chaque valeur venue d'une visiteuse par `escapeHtml` : prénom, nom, e-mail,
téléphone, objectif, message, sujet. Les libellés d'offre et de formule,
saisis par Élodie, y passent aussi. La version texte de l'e-mail est
construite à part, jamais en retirant les balises de la version HTML
(`US-34`).

### 4.5 En-têtes de sécurité

`next.config.mjs` déclare par `headers()`, pour toutes les routes :

| En-tête | Valeur |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `X-Frame-Options` | `DENY` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |

Il n'y a pas de `Content-Security-Policy` dans cette version. Une politique à
nonce demande un `proxy.ts`, que le projet exclut, et une politique avec
`unsafe-inline` n'apporterait rien. `poweredByHeader` vaut `false`.

## 5. Gestionnaire commun et erreurs

### 5.1 Contrat

```ts
// src/lib/http/errors.ts
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,                       // nom de la classe, ex. "SlotTaken"
    message: string,                             // message en français, affichable
    readonly fields?: Record<string, string>,
    readonly headers?: Record<string, string>,
  );
}
export class Unauthorized extends ApiError {}    // et une sous-classe par ligne de 5.3

// src/lib/http/handler.ts
type Ctx = { params: Promise<Record<string, string>> };
type Handler = (req: NextRequest, ctx: Ctx) => Promise<Response>;
export function handle(fn: Handler): Handler;
export function parseJson<T>(req: Request, schema: z.ZodType<T>): Promise<T>;
export function json(data: unknown, status?: number, headers?: Record<string, string>): Response;
```

Forme d'une réponse d'erreur :

```json
{ "error": "Certains champs sont invalides.", "code": "ValidationFailed",
  "fields": { "email": "Adresse e-mail invalide." } }
```

### 5.2 Algorithmes

`handle(fn)` :

1. Exécuter `fn(req, ctx)` et renvoyer sa réponse.
2. `ApiError` : `json({ error, code, fields }, status, headers)`.
3. `ZodError` : `ValidationFailed`, avec dans `fields` le premier message de
   chaque chemin, les segments joints par un point.
4. Erreur Prisma `P2025` (ligne absente) : `NotFound`.
5. Toute autre exception : `console.error("[api]", méthode, chemin,
   err.name)`, puis 500 `{ error: "Une erreur est survenue.", code:
   "Internal" }`. Ni le corps de la requête ni le message de l'exception ne
   sont renvoyés.

`parseJson(req, schema)` :

1. En-tête `content-type` sans `application/json` : `ValidationFailed`
   (« Format de requête inattendu. »).
2. En-tête `content-length` supérieur à 100 000 : `ValidationFailed`
   (« Requête trop volumineuse. »).
3. `JSON.parse` en échec : `ValidationFailed` (« Requête illisible. »).
4. `schema.parse(données)`, dont l'échec est traité par `handle`.

Les messages de zod sont en français : `z.config(z.locales.fr())` est appelé
une fois, dans `src/lib/http/handler.ts`.

### 5.3 Table des erreurs

| Classe | Composant | Code | Message type |
|---|---|---|---|
| `Unauthorized` | `requireAdminApi` | 401 | « Session expirée. Reconnecte-toi. » |
| `ForbiddenOrigin` | `assertSameOrigin` | 403 | « Requête refusée. » |
| `ValidationFailed` | `parseJson`, `handle`, toute route | 400 | « Certains champs sont invalides. » |
| `RateLimited` | `rateLimit` | 429 | « Trop de demandes. Réessaie dans {minutes} minutes. » |
| `NotFound` | toute route par identifiant, rubrique désactivée | 404 | « Élément introuvable. » |
| `InvalidCredentials` | `POST /api/auth/login` | 401 | « E-mail ou mot de passe incorrect. » |
| `AccountLocked` | `POST /api/auth/login` | 429 | « Trop de tentatives. Réessaie dans 15 minutes. » |
| `WeakPassword` | mot de passe, comptes | 400 | « Le mot de passe doit compter 12 caractères au moins. » |
| `LastAccount` | `DELETE /api/admin/users/[id]` | 409 | « Ce compte ne peut pas être supprimé. » |
| `UnknownSetting` | `setSettings` | 400 | « Réglage inconnu : {key}. » |
| `InvalidSettingValue` | `setSettings`, `parseRichText`, `parseFaq` | 400 | « Valeur invalide pour {label}. » |
| `SlotTaken` | `POST /api/bookings`, réactivation d'une réservation | 409 | « Ce créneau vient d'être pris. Choisis-en un autre. » |
| `SlotUnavailable` | `POST /api/bookings` | 409 | « Ce créneau n'est pas disponible. » |
| `FormulaNotBookable` | `POST /api/bookings`, `GET /api/availability` | 400 | « Cette formule ne se réserve pas en ligne. » |
| `PriceInvalid` | prix, formules | 400 | « Certains prix sont invalides. » |
| `StaleData` | `PUT /api/admin/prices` | 409 | « Ces tarifs ont été modifiés ailleurs. Recharge la page. » |
| `CatalogItemInUse` | suppression d'offre ou de formule | 409 | « Des réservations utilisent cet élément. Masque-le plutôt que de le supprimer. » |
| `UnsupportedMedia` | `POST /api/admin/media` | 415 | « Format non pris en charge. Utilise une image JPG, PNG ou WebP. » |
| `MediaTooLarge` | `POST /api/admin/media` | 413 | « Image trop lourde (4 Mo au plus). » |
| `MediaInUse` | `DELETE /api/admin/media/[id]` | 409 | « Cette image est encore utilisée : {emplacements}. » |
| `Internal` | `handle` | 500 | « Une erreur est survenue. » |

Les conditions exactes de `SlotTaken`, `SlotUnavailable` et
`FormulaNotBookable` sont dans `specs/04 §7`, celles des erreurs de catalogue
dans `specs/03 §6`. Une erreur n'est pas levée quand le champ leurre est
rempli (4.3) ni quand un e-mail de notification échoue (3.2).

## 6. Blog masqué

Le blog est conservé sans être revu (`specs/00 §3`, `US-23`).

| Élément | Comportement quand `feature.blog` vaut `false` |
|---|---|
| `src/app/(public)/blog/page.tsx`, `blog/[slug]/page.tsx` | première instruction : `notFound()` |
| `src/app/admin/(protected)/blog/**` | `notFound()` |
| `/api/admin/blog`, `/api/admin/blog/[id]` | `NotFound`, après `requireAdminApi` |
| Liens Blog (en-tête, pied de page, barre latérale, tableau de bord) | non rendus |
| Section « Conseils sport & nutrition » de l'accueil | supprimée du code |

Les routes d'écriture actuelles (`src/app/api/blog`) sont déplacées sous
`src/app/api/admin/blog`. La route publique `GET /api/blog` et la lecture
publique d'un article par identifiant disparaissent. Les articles restent en
base.

Dette connue : la page d'un article rend `BlogPost.content` par
`dangerouslySetInnerHTML`, seule exception du projet, marquée par un
commentaire qui cite cette section. Ce contenu est saisi par un compte du
back-office, pas par une visiteuse. Avant de réactiver le blog pour de bon,
convertir `content` en document de texte riche (`specs/05 §7`). L'écran
Paramètres le rappelle sous l'interrupteur.

## 7. Confidentialité

### 7.1 Mesure d'audience

Depuis le 2026-12-29, le site compte ses visites lui-même (demande du
propriétaire, pour mesurer l'effet de publicités). Il n'y a pas de bandeau
« accepter ou refuser » : le site ne dépose aucun cookie pour les visiteuses
et n'écrit rien sur leur appareil, et un choix sans effet est supprimé
(`US-39`). `CookieNotice` (`src/components/site/CookieNotice.tsx`) rend
toujours une phrase dans le pied de page, « Ce site mesure son audience sans
cookie », liée à `/confidentialite`. Le seul cookie du site est
`coachelo_session`, réservé au back-office. Le script Plausible reste
possible en plus, chargé seulement si `PLAUSIBLE_DOMAIN` est défini.

Ce qui est gardé : la table `AudienceDay` (`specs/02 §2`), une ligne par jour,
chemin, provenance, campagne et type d'appareil, avec quatre compteurs (pages
vues, visites, réservations, messages). Ni adresse IP, ni agent utilisateur,
ni identifiant : rien ne relie deux passages entre eux.

Côté navigateur (`src/lib/audience/client.ts`, `AudienceTracker` dans
`PublicShell`) :

1. Rien n'est envoyé si le navigateur signale Do Not Track ou Global Privacy
   Control.
2. À l'arrivée, le navigateur retient en mémoire de page le nom d'hôte du
   référent et les mots-clés `utm_source` et `utm_campaign`. Il les renvoie à
   chaque passage de la visite.
3. Une page vue part à l'arrivée et à chaque changement de chemin. Elle porte
   `entry: true` si c'est la première de la page chargée, hors rechargement et
   retour arrière, et si le référent n'est pas le site lui-même : c'est ce
   qui compte une visite.
4. Après un rechargement sans référent ni mot-clé, la provenance est perdue :
   le navigateur donne le site comme référent, lu « non attribuée ».
5. Une réservation ou un message envoyé avec succès part comme passage
   `booking` ou `contact` (`trackGoal`).

`POST /api/audience`, corps `audienceInput` :

1. `assertSameOrigin`, puis `rateLimit(key("audience", ip), 300, 3600)`,
   puis validation.
2. Répondre 204 sans rien compter pour un robot (`isBot`), une requête qui
   porte le cookie `coachelo_session`, ou un chemin hors des pages publiques
   (`countedPath`).
3. Provenance par `sourceOf` : `utm_source` d'abord, sinon le référent,
   regroupé sous un nom connu (Instagram, Facebook, Google…), sinon
   `direct`. Campagne par `cleanTag`. Appareil par `deviceOf`. Jour à Zurich.
4. `recordHit` incrémente la ligne du jour, ou la crée. Une création en
   double est rattrapée par une seconde incrémentation.

L'adresse IP ne sert qu'à la limite de fréquence, sous la forme d'une
empreinte effacée après 24 heures (4.1), comme pour les formulaires.

### 7.2 Newsletter

Les deux routes répondent `NotFound` quand `feature.newsletter` vaut `false`.

`POST /api/newsletter`, corps `{ email, website }` :

1. `rateLimit(key("newsletter", ip), 5, 3600)`, validation, champ leurre.
2. E-mail inconnu : créer le `NewsletterSubscriber` avec un `token` de
   32 octets aléatoires en hexadécimal. E-mail connu et désinscrit : remettre
   `unsubscribed` à `false`. E-mail connu et inscrit : ne rien faire.
3. Si `BREVO_API_KEY` est défini, synchroniser le contact. Un échec est
   journalisé sans changer la réponse.
4. Répondre 201 `{ ok: true }` dans les trois cas, pour ne pas révéler si une
   adresse est inscrite.

`GET /api/newsletter/unsubscribe?token=` : jeton hors `^[a-f0-9]{64}$` ou
inconnu, même réponse que pour un jeton valide. Jeton connu : passer
`unsubscribed` à `true`, et bloquer le contact chez Brevo si la clé est
définie. Réponse 303 vers `/?newsletter=desinscrite`. Aucune route ne
désinscrit à partir d'une adresse e-mail (`US-35`).

### 7.3 Ressources tierces et journaux

| Sujet | Règle |
|---|---|
| Polices | Playfair Display et Inter par `next/font/google`, donc servies par le site. Aucune requête vers Google dans le navigateur. |
| Images | Aucune image n'est chargée depuis un autre domaine. `images.remotePatterns` est vide, et les images par défaut sont des fichiers du dépôt (`specs/06`). |
| Carte | Si la page Contact affiche une carte, son chargement suit `specs/06`. Aucune autre ressource tierce. |
| Journaux | `console.error` ne reçoit que la méthode, le chemin, le nom de l'erreur et un identifiant de ligne. Jamais d'e-mail, de téléphone, de message, de mot de passe ni de jeton. |
| Réponses | Aucune réponse ne distingue « e-mail inconnu » de « mot de passe faux » ni « adresse inscrite » de « adresse inconnue ». |

## 8. Tests

Aides de `tests/helpers/http.ts` :

```ts
export function publicRequest(method: string, path: string, body?: unknown,
  headers?: Record<string, string>): NextRequest;          // Origin = SITE_URL
export function adminRequest(method: string, path: string, body?: unknown): Promise<NextRequest>;
                                                            // + cookie d'un compte de test
export function ctx(params?: Record<string, string>): { params: Promise<Record<string, string>> };
```

| Fichier | Cas |
|---|---|
| `tests/unit/session.test.ts` | jeton signé puis lu, jeton modifié d'un caractère refusé, jeton signé avec une autre clé refusé, jeton de plus de 12 heures refusé (`now` injecté), jeton d'algorithme `none` refusé |
| `tests/unit/origin.test.ts` | origine égale acceptée, origine différente refusée, `Referer` seul accepté, aucun en-tête refusé |
| `tests/unit/escape.test.ts` | `<img src=x onerror=alert(1)>` rendu sans chevron, apostrophe et guillemet échappés, `nl2br` appliqué après échappement |
| `tests/integration/rate-limit.test.ts` | cinq appels passent et le sixième lève `RateLimited` avec `Retry-After`, la fenêtre suivante repart de zéro (`now` injecté), deux clés ne se gênent pas, `resetLimit` efface |
| `tests/integration/auth-login.test.ts` | bon mot de passe : 200 et cookie `httpOnly`. E-mail inconnu et mot de passe faux : même statut, même corps. Cinq échecs puis le bon mot de passe : `AccountLocked`. Origine étrangère : 403. |
| `tests/integration/admin-guard.test.ts` | voir ci-dessous |
| `tests/integration/password.test.ts` | 11 caractères refusés, mot de passe actuel faux signalé sur le champ, après changement l'ancien cookie est refusé et le nouveau accepté, dernier compte non supprimable |
| `tests/integration/contact.test.ts` | message enregistré et e-mail présent dans `OUTBOX_DIR`. Un message `<script>alert(1)</script>` figure échappé dans le HTML de l'e-mail. Champ leurre rempli : 201 et aucune ligne créée. Sixième envoi : 429. |
| `tests/integration/newsletter.test.ts` | rubrique désactivée : 404. Inscription, désinscription par jeton, jeton inconnu sans erreur visible, aucune route de désinscription par e-mail. |
| `tests/integration/public-surface.test.ts` | la liste des fichiers `route.ts` hors `api/admin` est exactement celle des routes publiques de 3.1 |

`admin-guard.test.ts` parcourt le système de fichiers :

1. Lister tous les `route.ts` sous `src/app/api/admin`. Pour chaque méthode
   exportée parmi `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, appeler le
   gestionnaire sans cookie : statut 401 et `code = "Unauthorized"`.
2. Rappeler chaque méthode autre que `GET` avec un cookie valide et l'en-tête
   `Origin: https://ailleurs.example` : statut 403.
3. Vérifier qu'aucun fichier `middleware.ts` ou `proxy.ts` n'existe à la
   racine ni dans `src`.
4. Vérifier que tout `page.tsx` sous `src/app/admin` se trouve dans
   `(protected)` ou dans `login`, et que `(protected)/layout.tsx` appelle
   `requireAdminPage(`.

La redirection réelle des pages `/admin/*` sans session se contrôle sur un
serveur lancé, par `scripts/smoke.sh` : chaque page de `specs/05 §1.1`
répond par une redirection vers `/admin/login`, et l'en-tête
`x-middleware-subrequest` n'y change rien (`specs/08 §6`).

## 9. Ce qu'un implémenteur doit garder en tête

- `requireAdminApi(req)` est la première instruction de toute route sous
  `/api/admin`. Le test `admin-guard` échoue pour toute route qui l'oublie.
- La session d'une route se lit dans `req.cookies`, celle d'une page par
  `cookies()`, qui est une promesse en Next.js 16.
- Ne pas créer de `middleware.ts` ni de `proxy.ts`, même pour rediriger.
- Le `code` d'une erreur est le nom de sa classe. Les écrans s'appuient
  dessus, pas sur le texte du message.
- La réponse à une connexion ratée est la même, que l'e-mail existe ou non.
- Toute valeur saisie par une visiteuse passe par `escapeHtml` avant d'entrer
  dans un e-mail HTML.
- La limite de fréquence s'applique avant la validation du corps.
- Les clés de `RateLimit` sont des empreintes. Aucune adresse IP ni e-mail
  n'y figure en clair.
- Une route publique ne renvoie jamais un objet Prisma entier. Elle choisit
  ses champs.
- Les journaux ne contiennent aucune donnée personnelle.
- `SESSION_SECRET` absent ou de moins de 32 caractères arrête le démarrage
  (`specs/01 §4`).
