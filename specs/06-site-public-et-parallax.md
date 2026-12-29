# Site public et parallax

Pages publiques, gabarit commun, charte, moteur de mouvement et textes par
défaut. Les modèles sont dans `specs/02 §2`, les règles de prix dans
`specs/03`, le parcours de réservation dans `specs/04 §5`, le rendu du texte
riche et des médias dans `specs/05 §7` et `§8`. Les captures de référence sont
dans `specs/maquettes/`.

Contrat commun à toutes les pages :

```ts
// Toute page publique
export const dynamic = "force-dynamic";
export default async function Page(props: PageProps<"/chemin">) {
  const [settings, catalog] = await Promise.all([getSettings(), getCatalog()]);
  // rendu serveur, aucun appel à /api
}
```

Une page ne lit jamais un texte en dur quand une clé de la section 8 existe.
Un texte se lit par `settings["<clé>"]`, une liste par `lines(settings, clé)`,
un interrupteur par `flag(settings, clé)` (`specs/02 §4.1`).

## 1. Pages et routes

| Chemin | Fichier (`src/app/…`) | Contenu | Données lues |
|---|---|---|---|
| `/` | `(public)/page.tsx` | accueil en dix scènes (section 5) | réglages `home.*`, `places.*`, `brand.*`, catalogue, témoignages publiés |
| `/offres` | `(public)/offres/page.tsx` | trois familles, liste à la carte, conditions (6.1) | catalogue, `offers.*`, `pricing.launchUntil` |
| `/offres/[famille]` | `(public)/offres/[famille]/page.tsx` | détail d'une famille (6.2) | `getFamilyBySlug`, `offers.*`, `places.*` |
| `/a-propos` | `(public)/a-propos/page.tsx` | parcours d'Élodie (6.3) | `about.*`, `brand.*` |
| `/contact` | `(public)/contact/page.tsx` | formulaire et coordonnées (6.4) | `contactPage.*`, `contact.*` |
| `/reservation` | `(public)/reservation/page.tsx` | parcours de réservation (6.5) | catalogue, `booking.*`, `contact.*` |
| `/mentions-legales`, `/confidentialite`, `/cgv` | `(public)/<nom>/page.tsx` | texte légal (6.6) | `legal.*` |
| `/blog`, `/blog/[slug]` | `(public)/blog/…` | code actuel, inchangé | `feature.blog`, `BlogPost` |
| toute autre adresse | `not-found.tsx` | page 404 (6.7) | `brand.*` |

Règles :

1. `/offres/[famille]` accepte `sport`, `nutrition` et `hybride`. Toute autre
   valeur (dont `a-la-carte`) est réécrite par `next.config.mjs` vers une
   adresse sans route, pour que la page 404 soit rendue par le serveur
   (`FAMILY_PAGES`). Une de ces trois familles masquée, sans offre visible ou
   devenue de type `CARTE` appelle `notFound()`.
2. Les deux pages du blog commencent par
   `if (!flag(settings, "feature.blog")) notFound();` (`US-23`).
3. `next.config.mjs` déclare quatre redirections permanentes (`US-10`,
   `US-24`) :

   | Source | Destination |
   |---|---|
   | `/services` | `/offres` |
   | `/tarifs` | `/offres` |
   | `/nutrition` | `/offres/nutrition` |
   | `/temoignages` | `/#temoignages` |

4. Tout bouton « Réserver » mène à `/reservation`, avec `?formule=<id>` quand
   la formule est connue. Aucun bouton de réservation ne mène à `/contact`.
5. `src/app/sitemap.ts` liste les chemins publics visibles. `src/app/robots.ts`
   interdit `/admin` et `/api`.

## 2. Gabarit commun

### 2.1 `src/app/layout.tsx`

- `<html lang="fr" data-scroll-behavior="smooth">`, classes des deux polices.
- Polices chargées par `next/font/google`, sous-ensemble `latin`,
  `display: "swap"` : Playfair Display (graisses 400 et 500, romain et
  italique, variable `--font-display`) et Inter (400, 500, 600, variable
  `--font-text`).
- `generateMetadata` lit les réglages :

  | Champ | Valeur |
  |---|---|
  | `metadataBase` | `SITE_URL` |
  | `title.default` | `seo.title` |
  | `title.template` | `%s · <brand.name>` |
  | `description` | `seo.description` |
  | `openGraph.siteName` | `<brand.name> · <brand.title>` |
  | `openGraph.images` | `/media/<home.hero.image>` si le réglage est renseigné, sinon absent |
  | `robots` | index et suivi autorisés |
  | `alternates.canonical` | `./`, soit le chemin de la page sans paramètres |
  | `verification` | codes de `seo.googleVerification` et `seo.bingVerification` (2.6) |

- Le fichier `public/og-image.jpg` est supprimé : il porte l'ancien intitulé
  (`US-01`).
- Si `PLAUSIBLE_DOMAIN` est défini, le script Plausible est chargé avec
  `next/script`. Sinon aucune requête ne part vers un tiers.

### 2.2 `src/app/(public)/layout.tsx`

Rend, dans l'ordre : lien d'évitement « Aller au contenu », `Header`,
`<main id="contenu">` enveloppé par `MotionRoot`, `Footer`. `PublicShell`
rend aussi les données structurées de la section 2.6.

### 2.3 `Header` (`src/components/site/Header.tsx`)

Composant serveur qui lit les réglages et délègue l'état du menu mobile à un
composant client `HeaderNav`.

| Élément | Règle |
|---|---|
| Barre | `position: sticky`, `top: 0`, hauteur 72 px, fond ivoire à 80 % avec flou d'arrière-plan |
| Logo | `brand.logo` renseigné : image `/media/<id>` de 40 px de haut, `alt` = `brand.name`. Vide : monogramme (`/monogramme-site.png`, 48 px, `alt` vide) suivi de `brand.name` en Playfair Display (`US-03`) |
| Intitulé | `brand.title` en petites capitales espacées, masqué sous 640 px (`US-01`, `US-02`) |
| Menu | produit par `buildNav(settings)` |
| Bouton | « Réserver », pilule principale, vers `/reservation` |

```ts
// src/components/site/nav.ts
export interface NavItem { href: string; label: string }
export function buildNav(s: Settings): NavItem[];
// → Accueil (/), Offres (/offres), À propos (/a-propos), Contact (/contact),
//   puis Blog (/blog) seulement si feature.blog vaut "true"
```

Menu mobile (sous 1024 px) : bouton avec `aria-expanded` et `aria-controls`,
libellé « Ouvrir le menu » ou « Fermer le menu ». `Échap` et tout clic sur un
lien ferment le panneau et rendent le focus au bouton. Le lien de la page
courante porte `aria-current="page"`.

### 2.4 `Footer` (`src/components/site/Footer.tsx`)

Fond brun chaud. Le monogramme (64 px, `alt` vide) précède le nom, décision du 28 décembre 2026 qui remplace `US-04`.

| Colonne | Contenu |
|---|---|
| Présentation | `brand.name`, `brand.title`, `brand.credential` |
| Navigation | `buildNav(settings)` plus « Réservation » |
| Contact | produit par `contactLinks(settings)` |
| Newsletter | champ e-mail et bouton, seulement si `feature.newsletter` vaut `true`. Envoi vers `POST /api/newsletter` (`specs/07 §3`) |
| Ligne basse | « © <année> <brand.name> », liens Mentions légales, Confidentialité, CGV |

```ts
// src/components/site/contact-links.ts
export interface ContactLink { kind: "address" | "email" | "phone" | "instagram" | "hours";
                               label: string; href?: string }
export function contactLinks(s: Settings): ContactLink[];
```

Algorithme de `contactLinks` (`US-22`) :

1. Pour chaque réglage `contact.address`, `contact.email`, `contact.phone`,
   `contact.instagram`, `contact.hours`, ignorer la valeur vide après `trim`.
2. `email` : `href = "mailto:" + valeur`.
3. `phone` : `href = "tel:" + valeur` sans espaces. Aucune valeur de repli.
4. `instagram` : la valeur est une adresse `https://`. `label` vaut `@` suivi
   du dernier segment du chemin. Une valeur qui ne commence pas par
   `https://` est ignorée.
5. `address` et `hours` : pas de `href`.

### 2.5 Mention d'audience (`src/components/site/CookieNotice.tsx`)

Rendue seulement si `PLAUSIBLE_DOMAIN` est défini. C'est une ligne du pied de
page, pas un bandeau : « Ce site mesure son audience sans cookie. » suivie
d'un lien vers `/confidentialite` et d'un bouton « Ne pas me compter »
(`US-39`). Le bouton écrit `plausible_ignore=true` dans `localStorage`, clé
d'exclusion que le script Plausible respecte selon sa documentation, à
confirmer à l'implémentation. Son libellé devient « Me compter à nouveau » et
le second clic retire la clé. L'état se lit avec `useSyncExternalStore`, sans
`setState` dans un effet (`specs/00 §4.2`).

### 2.6 Référencement (`src/components/site/seo.ts`)

Ajouté le 2026-12-29 à la demande du propriétaire (« je veux que le site
soit répertorié »).

| Élément | Règle |
|---|---|
| Adresse de référence | chaque page publie `<link rel="canonical">` vers son propre chemin, sans paramètres (`/reservation?formule=…` renvoie à `/reservation`) |
| Validation des moteurs | `seo.googleVerification` rend `<meta name="google-site-verification">`, `seo.bingVerification` rend `<meta name="msvalidate.01">`. `verificationCode` accepte le code seul, la balise entière ou la forme `nom=code`, et ne garde que `[A-Za-z0-9_-]{8,120}`. Sans code valide, aucune balise |
| Données structurées | `PublicShell` rend un `<script type="application/ld+json">` : un `WebSite` et un `LocalBusiness` reliés par `@id`, remplis depuis `brand.*`, `contact.*`, `seo.description`, `home.hero.image` et `brand.logo`. Un réglage vide n'apparaît pas. Le caractère `<` est échappé, et la balise n'est écrite que par `JsonLd.tsx` |
| Description par page | `/offres`, `/contact` et `/reservation` prennent leur description dans `offers.hero.subtitle`, `contactPage.intro` et `booking.subtitle` (`metaDescription`, 160 caractères au plus, coupe au mot). Texte vide : la description du site |
| Titre | `/reservation` porte le titre « Réservation » |

Rien n'est envoyé à un moteur par le site. L'inscription dans Google Search
Console et Bing Webmaster Tools se fait à la main, avec le plan du site
`/sitemap.xml`.

## 3. Charte

### 3.1 Couleurs

Jetons de `tailwind.config.ts`, sous `theme.extend.colors` :

| Jeton | Valeur | Usage |
|---|---|---|
| `rose` | `#C8825B` | or rose : fond des boutons principaux, carte d'accent `rose`, filets |
| `terracotta` | `#B56A45` | survol de liens sur fond sombre, icônes |
| `terracotta-deep` | `#9C5532` | texte d'accent et liens sur fond clair |
| `rose-light` | `#E9A87C` | texte d'accent sur fond sombre, survol du bouton principal |
| `ink` | `#2E2A27` | brun chaud : texte, fonds sombres |
| `ivory` | `#FBF7F4` | fond principal. Le blanc pur n'est pas utilisé |
| `nude` | `#F9E7E1` | blocs et cartes claires |
| `taupe` | `#7A6B63` | texte secondaire, sur fond ivoire seulement |
| `sage` | `#A8B5A0` | carte d'accent `sage`, états positifs |
| `line` | `#E5DDD7` | séparateurs |

Rapports de contraste mesurés (formule WCAG 2.1), qui fixent les associations
permises pour du texte courant :

| Texte | Fond | Rapport | Verdict AA (4,5) |
|---|---|---|---|
| `ink` | `ivory` | 13,35 | oui |
| `ink` | `nude` | 11,88 | oui |
| `taupe` | `ivory` | 4,80 | oui |
| `taupe` | `nude` | 4,27 | non : sur fond `nude`, le texte secondaire est en `ink` à 80 % |
| `terracotta-deep` | `ivory` | 5,24 | oui |
| `terracotta-deep` | `nude` | 4,67 | oui |
| `rose` | `ivory` | 2,90 | non : `rose` ne sert jamais de couleur de texte sur fond clair |
| `ivory` | `ink` | 13,35 | oui |
| `rose-light` | `ink` | 7,01 | oui |
| `ink` | `rose` | 4,61 | oui |
| blanc | `rose` | 3,09 | non : pas de texte blanc sur or rose |
| `ink` | `sage` | 6,62 | oui |
| `ivory` | `sage` | 2,02 | non |

### 3.2 Typographie

| Jeton | Police | Bureau (1024 px et plus) | Mobile | Usage |
|---|---|---|---|---|
| `display` | Playfair Display 400 | 120 px, interligne 1,02, approche −0,02 em | 48 px, interligne 1,08 | titre du hero et de l'appel final |
| `h2` | Playfair Display 400 | 64 px, interligne 1,1 | 36 px, interligne 1,15 | titre de scène |
| `h3` | Playfair Display 400 | 40 px, interligne 1,18 | 28 px | titre de carte, nom d'offre |
| `h4` | Playfair Display 400 | 28 px, interligne 1,25 | 22 px | sous-titre, question de FAQ |
| `body-lg` | Inter 400 | 19 px, interligne 1,65 | 17 px | chapô, texte de scène |
| `body` | Inter 400 | 17 px, interligne 1,65 | 16 px | texte courant |
| `small` | Inter 400 | 15 px, interligne 1,55 | 14 px | légendes |
| `label` | Inter 500 | 12 px, capitales, approche 0,12 em | 12 px | sur-titre, bouton |

Le mot d'accent d'un titre (clés `…titleAccent`) est rendu en italique dans
un `<em>`, en `rose-light` sur fond sombre et en `terracotta-deep` sur fond
clair.

### 3.3 Composants de base

| Élément | Règle |
|---|---|
| Bouton principal | pilule (`border-radius: 9999px`), fond `rose`, texte `ink`, jeton `label`, hauteur minimale 48 px. Survol : fond `rose-light` |
| Bouton secondaire, fond sombre | pilule, bordure `ivory` à 60 %, texte `ivory` |
| Bouton secondaire, fond clair | pilule, bordure `ink`, texte `ink` |
| Carte | rayon 24 px, fond `nude` ou `ivory`, ombre `0 12px 36px -18px rgba(46,42,39,.18)` |
| Champ de formulaire | rayon 12 px, bordure `line`, fond `ivory`, hauteur 48 px |
| Conteneur | largeur maximale 1280 px, marges latérales 16 px (mobile) et 32 px |

Accents de famille (`OfferFamily.accent`, `specs/02 §3`) :

| Accent | Fond | Texte | Bouton de la carte |
|---|---|---|---|
| `dark` | `ink` | `ivory` | principal |
| `sage` | `sage` | `ink` | fond `ink`, texte `ivory` |
| `rose` | `rose` | `ink` | fond `ivory`, texte `ink` |

### 3.4 Longs textes (`US-20`)

La classe utilitaire `text-long` s'applique aux paragraphes de texte riche et
aux réglages de type `longtext` :

```css
.text-long { text-align: left; max-width: 68ch; }
@media (min-width: 768px) {
  .text-long { text-align: justify; hyphens: auto; -webkit-hyphens: auto; }
}
```

La césure repose sur `lang="fr"`. Un paragraphe aligné explicitement dans
l'éditeur (`specs/05 §7`) garde son alignement.

## 4. Moteur de mouvement

Tout le code est dans `src/components/motion/`. Les valeurs viennent du HTML
de l'accueil long généré par Stitch.

### 4.1 Interdictions

- `background-attachment: fixed`, nulle part dans le dépôt (`US-26`).
- Un écouteur `scroll` ou `resize` hors de `MotionRoot`.
- L'animation d'une propriété autre que `transform` et `opacity`.
- Une bibliothèque d'animation.

### 4.2 Calculs purs, `math.ts`

```ts
export function clamp01(x: number): number;
/** Décalage vertical en px d'un élément selon sa distance au centre de la fenêtre. */
export function parallaxOffset(rectTop: number, rectHeight: number,
                               viewportH: number, speed: number): number;
// = (rectTop + rectHeight / 2 - viewportH / 2) * speed

/** Progression d'entrée d'un bloc dans la fenêtre. */
export function enterProgress(rectTop: number, viewportH: number,
                              start = 0.9, end = 0.4): number;
// = clamp01((start * viewportH - rectTop) / ((start - end) * viewportH))

export function heroScale(scrollY: number, viewportH: number,
                          from = 1.15, to = 1, overVh = 0.8): number;
// = from - clamp01(scrollY / (viewportH * overVh)) * (from - to)

export function activeIndex(progress: number, count: number): number;
// = min(count - 1, floor(progress * count))

export function revealedCount(progress: number, count: number): number;
// = floor(progress * count) ; le mot d'indice i est révélé si i <= résultat

export function effectiveSpeed(speed: number, viewportW: number): number;
// viewportW < 768 → speed / 2 ; sinon speed
```

### 4.3 `MotionRoot`

Contrat :

```ts
export interface FrameMetrics { scrollY: number; viewportW: number; viewportH: number }
export type FrameCallback = {
  read(m: FrameMetrics): void;   // mesures : getBoundingClientRect uniquement
  write(m: FrameMetrics): void;  // écritures : style.transform et style.opacity uniquement
};
export function MotionRoot(props: { children: React.ReactNode }): JSX.Element; // "use client"
export function useMotionFrame(cb: FrameCallback): void; // no-op si le mouvement est coupé
export function useMotionEnabled(): boolean;
```

Algorithme :

1. Au montage, lire `matchMedia("(prefers-reduced-motion: reduce)")`. Si la
   préférence est active : ne rien enregistrer, ne poser aucun écouteur,
   `useMotionEnabled()` renvoie `false`. Fin.
2. Sinon poser `data-motion="on"` sur `<html>`, puis un écouteur `scroll` et
   un écouteur `resize` sur `window`, tous deux `{ passive: true }`.
3. Chaque événement demande une image par `requestAnimationFrame` si aucune
   n'est déjà en attente (drapeau `ticking`).
4. À l'image : construire `FrameMetrics` une fois, appeler tous les `read`,
   puis tous les `write`. Aucune lecture de mise en page après la première
   écriture.
5. Appeler une image au montage et à chaque enregistrement d'un rappel, pour
   poser l'état initial.
6. Si la préférence de mouvement change en cours de visite : retirer
   `data-motion`, retirer les écouteurs, vider `transform` et `opacity` des
   éléments enregistrés.
7. Au démontage : retirer les écouteurs et annuler l'image en attente.

`useMotionFrame` enregistre le rappel à l'effet de montage et le retire au
démontage. Les valeurs écrites sont arrondies à deux décimales.

### 4.4 Composants

| Composant | Props | Rendu | Effet |
|---|---|---|---|
| `Parallax` | `speed?: number`, `zoom?: { from: number; to: number; overVh: number }`, `as?`, `className?` | un bloc avec `will-change: transform` | `speed` : `translate3d(0, parallaxOffset(…, effectiveSpeed(speed, viewportW)), 0)`. `zoom` : `scale(heroScale(scrollY, …))`. Les deux peuvent se combiner |
| `ScrollScene` | `from?: number` (0,9), `to?: number` (0,2), `as?`, `id?`, `className?` | une `<section>` ou un `<div>` dans le flux de la page, jamais collé à l'écran | progression `enterProgress(rect.top, viewportH, from, to)` : 0 quand le bord haut est à `from` hauteurs de fenêtre du haut de l'écran, 1 quand il arrive à `to`. Exposée par le contexte `useSceneProgress(): { subscribe, get }` |
| `WordReveal` | `text: string`, `as?` | un `<span>` par mot, le texte complet (sans astérisque) dans une copie `sr-only`, mots en `aria-hidden` | mot `i` révélé si `i <= revealedCount(progress, n)`, sinon opacité 0,18. Les trois derniers mots révélés sont en `terracotta`, puis prennent leur teinte. Mots d'accent (`words.ts`) en italique `terracotta-deep` : ceux entourés d'astérisques, sinon la fin de phrase après la dernière virgule (six mots au plus) |
| `SceneMove` | `x?`, `y?` (décalage de départ en % de la taille du bloc), `xVw?` (en % de la largeur de la fenêtre), `rotate?: [départ, repos]`, `range?: [début, fin]`, `power?` (3) | un bloc posé, incliné de l'angle de repos | sur la part `range` de la progression : glisse depuis son décalage, pivote et s'éclaircit, selon `easeOut(t, power)` |
| `SceneDrift` | enfants, `className?` | un bloc | s'élève de 64 px et passe à l'opacité 0,1 à mesure que la progression avance |
| `StackCards` | enfants | chaque enfant en `position: sticky` avec `top` de 96, 112, 128 px puis +16 px par carte, espacement vertical 48 px | CSS seul, aucun rappel. Les hauteurs supposent un en-tête de 72 px |

`WordReveal`, `SceneMove`, `SceneDrift` et `StepHighlight` se placent dans une
`ScrollScene` et lisent sa progression. La progression n'est pas un état React :
elle est poussée aux abonnés dans la phase `write`, sans nouveau rendu.

Décision du 29 décembre 2026 (retour du propriétaire, « il ne faut pas que
l'effet parallaxe bloque, ça doit être fluide partout ») : aucun bloc du site
public n'est collé à l'écran pendant le défilement. `PinnedScene`, `CrossFade`,
la classe `PIN_FIT` et le titre collant du parcours de la page À propos sont
retirés. `StackCards`, retiré le même soir, est rétabli sur les cartes d'offres
de l'accueil à la demande du propriétaire (« le chevauchement c'était bien »). Restent collants l'en-tête, `FamilyTabs` et le
récapitulatif de la réservation, qui sont de la navigation. Chaque scène a la
hauteur de son contenu et ses effets se jouent à son passage dans la fenêtre.

### 4.5 Sans JavaScript, sans mouvement, sur mobile

| Situation | Comportement |
|---|---|
| JavaScript absent ou `prefers-reduced-motion` | `data-motion` absent. Tous les mots de `WordReveal` sont à l'opacité 1, les blocs de `SceneMove` sont posés à leur angle de repos, aucun autre `transform` n'est posé |
| Largeur inférieure à 768 px | mêmes effets, vitesses de `Parallax` divisées par deux (`effectiveSpeed`), entrées latérales de `RevealBlock` deux fois plus courtes, zoom du hero conservé |
| Tout cas | le HTML rendu par le serveur contient tout le texte et toutes les images. Aucun contenu n'attend un observateur pour apparaître |

Le sélecteur `[data-motion="on"]` porte donc seul les styles d'animation :
opacité initiale 0,2 des mots, superposition des images, hauteurs en `vh`.

### 4.6 Tests

`tests/unit/motion-math.test.ts` :

| Fonction | Cas | Attendu |
|---|---|---|
| `parallaxOffset` | `(400, 200, 800, 0.15)` | `15` |
| `parallaxOffset` | `(500, 200, 800, -0.12)` | `-24` |
| `enterProgress` | `(0, 800, 0, -0.75)`, `(-300, 800, 0, -0.75)`, `(-900, 800, 0, -0.75)` | `0`, `0.5`, `1` |
| `enterProgress` | `(720, 800)` puis `(320, 800)` | `0` puis `1` |
| `heroScale` | `(0, 800)`, `(320, 800)`, `(2000, 800)` | `1.15`, `1.075`, `1` |
| `activeIndex` | `(0.999, 3)`, `(1, 3)`, `(0.34, 3)` | `2`, `2`, `1` |
| `revealedCount` | `(0.5, 18)` | `9` |
| `effectiveSpeed` | `(0.12, 390)`, `(0.12, 1024)` | `0.06`, `0.12` |

Les comparaisons de nombres décimaux tolèrent un écart de `1e-9`.

## 5. Accueil scène par scène

Chaque scène est un composant de `src/components/site/home/`. La maquette de
référence est l'accueil long du projet Stitch (`specs/maquettes/README.md`).

| Ordre | Scène (`id`) | Composant | Contenu | Effet | Réglages lus |
|---|---|---|---|---|---|
| 1 | Hero (`accueil`) | `HeroScene` | sur-titre, titre `display` avec mot d'accent, sous-titre, deux boutons (`/reservation`, `/contact`), ligne `brand.credential` | `ScrollScene from={0} to={-0.75}`. Photo plein cadre à l'opacité 0,6 sous un dégradé `ink`, `Parallax speed={-0.25} zoom {1.15, 1, 0.8}`. Bloc de texte en `Parallax speed={-0.12}` dans un `SceneDrift` | `home.hero.*`, `brand.credential` |
| 2 | Manifeste (`manifeste`) | `ManifestoScene` | une phrase en `h2` au jeton `type-manifesto`, sur fond `nude` et halos `Backdrop tone="warm"`, devant le logo du site (`brand.logo`, sinon le monogramme du dépôt) en grand, à l'opacité 0,3 | le logo arrive en deux moitiés, la même image coupée au milieu par `clip-path` : la gauche part du bord gauche de l'écran, la droite du bord droit (`SceneMove xVw={∓54} rotate={[∓32, 0]} power={1.7}`), et elles s'emboîtent quand le logo est au centre (`ScrollScene from={0.92} to={0.36}` mesurée sur le logo). La phrase a sa propre `ScrollScene from={0.82} to={0.32}` et son `WordReveal` | `home.manifesto`, `brand.logo` |
| 3 | Trois lieux (`lieux`) | `PlacesScene` | sur-titre et titre, puis trois cartes photo côte à côte (empilées sous 768 px), numérotées, avec le nom du lieu et son texte sur un dégradé `ink`. La carte du milieu est décalée vers le bas | les cartes arrivent de la gauche, du bas et de la droite (`RevealBlock`, 160 px) puis glissent en `Parallax` (0,05, -0,04, 0,05) | `home.places.*`, `places.gym`, `places.outdoor`, `places.online` |
| 4 | Offres (`offres`) | `FamiliesScene` | une carte par famille visible de type `FAMILY` : nom, `tagline`, nombre d'offres, prix d'appel (`specs/03 §5`), lien « Voir les formules » vers `/offres/<slug>` | `StackCards` : les cartes se recouvrent en collant sous l'en-tête, couleurs de l'accent de la famille | `home.offers.*`, catalogue |
| 5 | Méthode nutrition (`methode`) | `NutritionScene` | sur-titre, titre, trois étapes numérotées | photo de fond à l'opacité 0,3, haute de 120 %, `Parallax speed={0.15}`. Titre en `RevealBlock` depuis la gauche, étapes en `RevealBlock` depuis la gauche, le bas et la droite. Étape `i` à l'opacité 1 si `i <= activeIndex(progress, 3)`, sinon 0,6, la progression venant d'une `ScrollScene from={0.8} to={0.3}` autour des étapes | `home.nutrition.*` |
| 6 | À propos (`a-propos`) | `AboutScene` | portrait 3:4, sur-titre, titre, texte long, pastilles de `home.about.credentials`, lien vers `/a-propos` | portrait en `Parallax speed={0.08}`, texte en `Parallax speed={-0.05}` | `home.about.*` |
| 7 | Témoignages (`temoignages`) | `TestimonialsScene` | une citation en `h2` italique par écran, prénom et programme | aucun rappel, une section de 100 vh par citation sous `[data-motion="on"]` | `home.testimonials.eyebrow`, `Testimonial` publiés, six au plus |
| 8 | Étapes (`parcours`) | `StepsScene` | quatre étapes numérotées sur une ligne horizontale | la ligne est un filet `rose` en `transform: scaleX(enterProgress(…))`, origine à gauche | `home.steps.*` |
| 9 | FAQ (`faq`) | `FaqScene` | questions en `<details>` et `<summary>` | aucun | `home.faq.title`, `home.faq.items` |
| 10 | Appel final (`reserver`) | `FinalCtaScene` | titre `display` avec mot d'accent, boutons « Réserver une séance » et « Me contacter » | photo plein cadre haute de 120 %, opacité 0,45, `Parallax speed={0.12}` | `home.cta.*` |

Règles :

1. La scène 3 affiche les trois libellés des réglages `places.*`. Aucun
   quatrième lieu, aucune mention du domicile (`US-05`, `US-06`).
2. La scène 4 suit l'ordre `sortOrder` des familles (`US-07`). Une famille
   sans prix d'appel n'affiche pas de ligne de prix.
3. La scène 7 n'est rendue que si `feature.testimonials` vaut `true` et qu'au
   moins un témoignage est publié. Le lien `/#temoignages` reste valide sans
   elle : il mène au haut de page.
4. La scène 5 renvoie vers `/offres/nutrition` par un lien « Voir les
   formules nutrition » (`US-15`).
5. Il n'y a aucune scène de blog (`US-23`).
6. Un seul `<h1>` : le titre du hero. Chaque autre scène ouvre par un `<h2>`.

## 6. Autres pages

### 6.1 Offres (`/offres`)

| Ordre | Bloc | Contenu |
|---|---|---|
| 1 | Hero court, fond `ivory` | `offers.hero.*` |
| 2 | `FamilyTabs` | `<nav aria-label="Familles d'offres">` collante sous l'en-tête (`top: 72px`), un lien d'ancre par famille visible puis « À la carte ». Le lien de la famille à l'écran porte `aria-current="true"`, repéré par `IntersectionObserver` |
| 3 | Un chapitre par famille de type `FAMILY` (`<section id="<slug>">`) | fond de l'accent, photo de la famille en `Parallax speed={0.12}`, nom en `h2`, `tagline`, note de lancement (`offers.launchNote`, affichée selon `specs/03 §4`), grille de `OfferCard` (`specs/03 §3`), lien « Tout le détail » vers `/offres/<slug>` |
| 4 | À la carte (`<section id="a-la-carte">`) | `offers.carte.*`, puis `FormulaTable` de la famille `CARTE` (`US-45`). La ligne du bon cadeau mène à `/contact?sujet=Bon%20cadeau` |
| 5 | Conditions | `offers.conditions.title` et la liste `offers.conditions.items` (`US-46`) |
| 6 | Appel final | `offers.cta.*`, bouton vers la réservation de l'appel découverte (6.5) |

Une famille masquée ou sans offre visible disparaît avec son onglet. Le
tableau comparatif de la maquette n'est pas repris : aucun comparatif
chiffré ni montant d'économie n'est affiché (`specs/00 §7`). Les codes
internes de la grille (S1, N2, H3) n'apparaissent pas (`US-11`).

### 6.2 Détail d'une famille (`/offres/[famille]`)

| Ordre | Bloc | Contenu |
|---|---|---|
| 1 | Hero | fil d'Ariane « Offres / <nom> », nom de la famille en `display`, `tagline`. `ScrollScene from={0} to={-0.7}` haute de 82 % de l'écran au moins, photo en `Parallax speed={-0.25} zoom {1.15, 1, 0.8}`, texte dans un `SceneDrift` |
| 2 | `FamilyTabs` | liens vers les trois pages de famille, la page courante en `aria-current="page"` |
| 3 | Une scène par offre visible | photo de l'offre en `Parallax speed={0.08}`, alternée à gauche puis à droite. `tag` s'il existe, nom en `h2`, `format`, `PriceTag` de la formule mise en avant, liste `includes`, ligne « Pour qui » (`audience`), lieux (`places` traduits par les réglages `places.*`), `description` rendue par `RichText`, puis `FormulaTable` de toutes les formules visibles |
| 4 | Passerelle | si la famille n'est pas `hybride` et que `hybride` est visible : carte d'accent `rose` vers `/offres/hybride` |
| 5 | Conditions | même bloc que 6.1 |
| 6 | Appel final | « On commence ? », boutons « Réserver une séance » et « Appel découverte offert » |

Action d'une ligne de `FormulaTable` selon `Formula.bookingMode` :

| Valeur | Libellé | Lien |
|---|---|---|
| `SLOT` | « Réserver » | `/reservation?formule=<id>` |
| `REQUEST` | « Demander » | `/reservation?formule=<id>` |
| `NONE` | aucun bouton | |

### 6.3 À propos (`/a-propos`)

| Ordre | Bloc | Effet | Réglages |
|---|---|---|---|
| 1 | Hero : titre à gauche, portrait à droite | portrait en `Parallax speed={0.08}` | `about.hero.*` |
| 2 | Parcours en quatre étapes, titre de l'étape à gauche, texte à droite | filet vertical en `scaleY(enterProgress(…))` | `about.timeline.*` |
| 3 | Citation plein cadre sur fond `ink` | aucun | `about.quote` |
| 4 | Trois valeurs numérotées | aucun | `about.values.*` |
| 5 | Diplômes et formations | aucun | `about.credentials` |
| 6 | Galerie de quatre photos au plus, rendue seulement si une image est renseignée | défilement horizontal natif (`overflow-x: auto`, `scroll-snap`) | `about.gallery.*` |
| 7 | Appel final | aucun | `about.cta.title` |

### 6.4 Contact (`/contact`)

Formulaire client `ContactForm` (`src/components/site/ContactForm.tsx`) :

| Champ | Nom | Règle |
|---|---|---|
| Prénom | `firstName` | obligatoire, 2 à 80 caractères |
| Nom | `lastName` | facultatif |
| E-mail | `email` | obligatoire |
| Téléphone | `phone` | facultatif |
| Sujet | `topic` | liste de `contactPage.topics`, présélection par `?sujet=<libellé>` |
| Message | `message` | obligatoire, 5 à 3 000 caractères |
| Consentement | `consent` | case obligatoire, lien vers `/confidentialite` |
| Leurre | `website` | champ masqué hors écran, `tabindex="-1"`, `autocomplete="off"`. Rempli : la demande est rejetée par l'API |

Le formulaire envoie du JSON à `POST /api/contact` (`specs/07 §3`). Succès :
le formulaire laisse place à `contactPage.successText`, annoncé par
`role="status"`. Erreur : le message de l'API s'affiche au-dessus du bouton
dans un bloc `role="alert"`, les champs gardent leur valeur. Sans JavaScript,
un bloc `<noscript>` donne l'adresse `contact.email` si elle est renseignée.

Colonne de droite : carte sombre de l'appel découverte
(`contactPage.discovery*`, bouton vers la réservation de l'appel découverte,
6.5), coordonnées produites par `contactLinks`, puis la carte. La carte est
un bouton « Afficher la carte » qui insère l'`<iframe>` OpenStreetMap au clic,
pour ne joindre aucun tiers sans action de la visiteuse. Elle n'existe que si
`contactPage.mapEmbedUrl` est renseigné et commence par
`https://www.openstreetmap.org/export/embed.html`.

### 6.5 Réservation (`/reservation`)

Hero court (`booking.title`, `booking.titleAccent`, `booking.subtitle`), puis
`BookingFlow` (`specs/04 §5`) qui reçoit les formules réservables du
catalogue et la valeur de `searchParams.formule`. Sous le parcours : la carte
de l'appel découverte et les coordonnées. Aucun effet de mouvement sur les
champs. Le lien « appel découverte » des autres pages mène à `/reservation`
avec la formule d'appel découverte présélectionnée, selon la règle de
présélection de `specs/04 §5`.

### 6.6 Pages légales

Chaque page rend un `<h1>` puis le réglage `legal.*` correspondant par
`RichText`, dans une colonne de 68 caractères. Les trois textes par défaut
(section 8.6) ne contiennent ni numéro factice, ni mention du domicile, ni
« Personal Trainer » (`US-05`, `US-22`, `US-39`). L'adresse, l'e-mail et le
téléphone de l'éditrice ne sont pas écrits dans le texte : un bloc
« Coordonnées » produit par `contactLinks` les affiche sous le titre des
mentions légales. Ces textes sont des modèles : ils doivent être relus par
une personne compétente en droit suisse avant la mise en ligne.

### 6.7 Page 404 (`src/app/not-found.tsx`)

Fond `ivory`, « 404 » en `display` `terracotta-deep`, titre « Page
introuvable », une phrase, boutons « Retour à l'accueil » et « Me contacter ».
Uniquement des jetons de la section 3 (`US-41`).

## 7. Images et performance

Composant serveur `SiteImage` (`src/components/site/SiteImage.tsx`) :

```ts
export interface SiteImageProps {
  mediaId: string | null | undefined;        // identifiant de MediaFile
  fallback: "scene-dark" | "scene-light" | "portrait";
  alt?: string;          // défaut : MediaFile.alt. "" pour une image décorative
  priority?: boolean;    // vrai pour la seule image du hero de chaque page
  className?: string;
}
```

Algorithme :

1. `mediaId` renseigné et `MediaFile` trouvé (`specs/05 §8`) : rendre
   `<img src="/media/<id>" width="<width>" height="<height>" alt decoding="async">`.
2. Sinon rendre l'image de repli `/placeholders/<fallback>.svg` avec ses
   dimensions fixes (1600 × 1000 pour les scènes, 900 × 1200 pour le
   portrait) et `alt=""`.
3. `priority` : `loading="eager"` et `fetchpriority="high"`. Sinon
   `loading="lazy"`.

Règles :

- `next/image` n'est pas utilisé (aucune optimisation serveur,
  `specs/00 §4.6`). La règle ESLint `@next/next/no-img-element` est coupée
  pour `SiteImage.tsx` seulement.
- Les trois images de repli sont des SVG du dépôt, dans
  `public/placeholders/` : un dégradé `ink` vers `terracotta`, un dégradé
  `nude` vers `ivory`, un portrait neutre. Aucune photo de banque d'images
  n'est livrée.
- Aucune adresse `images.unsplash.com` dans le code ni dans les valeurs par
  défaut (`US-21`, `US-28`). `next.config.mjs` ne déclare plus de
  `remotePatterns`.
- Chaque emplacement d'image est un réglage de type `image` de la section 8
  ou un champ `imageId` du catalogue. Élodie les remplit depuis le
  back-office (`US-21`).
- Budget : la photo du hero de l'accueil s'affiche en moins de 2,5 secondes
  (LCP) sur un profil 4G simulé de Lighthouse mobile. La mesure se fait à la
  recette (`specs/08 §6`), avec une photo réelle téléversée.
- Les polices sont servies par le site (`next/font`). En dehors de Plausible
  et de la carte au clic, une page publique ne joint aucun tiers.

## 8. Réglages de contenu par page

Clés à ajouter à `REGISTRY` (`specs/02 §4`). Chaque groupe est un onglet de
l'écran Contenu du back-office. Les valeurs par défaut sont en français,
au tutoiement, sans « Personal Trainer » et sans domicile.

### 8.1 Groupe « Accueil »

| Clé | Type | Défaut |
|---|---|---|
| `home.hero.eyebrow` | text | `Coach sportive & Nutrition · Cugy, Suisse` |
| `home.hero.title` | text | `Ton corps, à ton` |
| `home.hero.titleAccent` | text | `rythme.` |
| `home.hero.subtitle` | longtext (160) | `Coaching sportif et nutrition, en salle à Cugy, en extérieur et en ligne.` |
| `home.hero.ctaPrimary` | text | `Réserver une séance` |
| `home.hero.ctaSecondary` | text | `Appel découverte offert` |
| `home.hero.image` | image | vide |
| `home.manifesto` | longtext (200) | `Je ne te vends pas un programme. Je t'apprends à écouter ton corps, puis à le faire progresser.` |
| `home.places.eyebrow` | text | `Où s'entraîner` |
| `home.places.title` | text | `Trois façons de s'entraîner` |
| `home.places.gymText` | longtext | `Un espace équipé, calme et lumineux pour progresser en toute confiance.` |
| `home.places.outdoorText` | longtext | `Au grand air et en petit groupe, pour travailler le souffle, la force et la mobilité.` |
| `home.places.onlineText` | longtext | `Ton suivi structuré et humain, où que tu sois.` |
| `home.places.gymImage`, `home.places.outdoorImage`, `home.places.onlineImage` | image | vides |
| `home.offers.eyebrow` | text | `Accompagnement` |
| `home.offers.title` | text | `Des offres pensées pour durer` |
| `home.nutrition.eyebrow` | text | `Méthode` |
| `home.nutrition.title` | text | `La nutrition, moitié du chemin` |
| `home.nutrition.step1Title`, `step2Title`, `step3Title` | text | `Bilan`, `Plan`, `Suivi` |
| `home.nutrition.step1Text` | longtext | `On fait le point sur ton rythme de vie, tes habitudes alimentaires et tes objectifs.` |
| `home.nutrition.step2Text` | longtext | `Des repères concrets et simples, adaptés à ton quotidien, sans interdits ni pesée permanente.` |
| `home.nutrition.step3Text` | longtext | `On ajuste étape après étape selon ton énergie, tes séances et tes progrès.` |
| `home.nutrition.image` | image | vide |
| `home.about.eyebrow` | text | `À propos` |
| `home.about.title` | text | `De soignante à coach` |
| `home.about.text` | longtext | `Pendant huit ans, j'ai exercé comme infirmière diplômée. Ce métier m'a appris à écouter, à observer le corps dans sa globalité et à accompagner chaque personne avec rigueur et bienveillance. Aujourd'hui, je mets cette expérience au service de ton entraînement et de ta nutrition.` |
| `home.about.credentials` | list | `Infirmière diplômée` / `Fitness Trainer certifiée FITSPRO` / `Conseillère en nutrition` |
| `home.about.linkLabel` | text | `Lire mon histoire` |
| `home.about.image` | image | vide |
| `home.testimonials.eyebrow` | text | `Témoignages` |
| `home.steps.eyebrow` | text | `Ton parcours` |
| `home.steps.title` | text | `Comment ça se passe` |
| `home.steps.step1Title` à `step4Title` | text | `Appel découverte`, `Bilan & objectifs`, `Programme sur mesure`, `Suivi & résultats` |
| `home.steps.step1Text` | longtext | `Un premier échange offert de 20 minutes pour faire connaissance et poser tes questions.` |
| `home.steps.step2Text` | longtext | `On regarde ton point de départ, tes contraintes et ce que tu veux construire.` |
| `home.steps.step3Text` | longtext | `Des séances et des repères nutritionnels adaptés à ta réalité, à Cugy, dehors ou en ligne.` |
| `home.steps.step4Text` | longtext | `Des ajustements réguliers pour ancrer tes progrès dans la durée.` |
| `home.faq.title` | text | `On répond à tes questions` |
| `home.faq.items` | faq | les quatre questions ci-dessous |
| `home.cta.title` | text | `Prête à te` |
| `home.cta.titleAccent` | text | `lancer ?` |
| `home.cta.image` | image | vide |

FAQ par défaut, sérialisée en JSON `[{ "q": …, "a": … }]` (`specs/05 §7`) :

| Question | Réponse |
|---|---|
| `Dois-je déjà avoir un bon niveau sportif ?` | `Non. Chaque séance est adaptée à ton niveau, que tu reprennes après une pause ou que tu veuilles structurer ta progression.` |
| `Où se passent les séances ?` | `En salle à Cugy, en extérieur à Poliez-Pittet en petit groupe, ou en ligne. Tu choisis le cadre qui te convient.` |
| `Que se passe-t-il si je dois annuler ?` | `L'annulation est gratuite jusqu'à 24 heures avant la séance. Passé ce délai, la séance est due.` |
| `Mon assurance complémentaire rembourse-t-elle les séances ?` | `Non. Mes prestations ne sont pas prises en charge par les assurances complémentaires. Je préfère te le dire avant que tu réserves.` |

### 8.2 Groupe « Offres »

| Clé | Type | Défaut |
|---|---|---|
| `offers.hero.eyebrow` | text | `Offres` |
| `offers.hero.title` | text | `Choisis ton` |
| `offers.hero.titleAccent` | text | `chemin.` |
| `offers.hero.subtitle` | longtext | `Sport, nutrition, ou les deux. Trois familles, des formules claires et des prix annoncés.` |
| `offers.launchNote` | text (160) | `Tarif de lancement jusqu'au {date}. Il reste acquis pendant toute la durée de ton accompagnement.` |
| `offers.carte.title` | text | `À la carte` |
| `offers.carte.text` | longtext | `Des prestations ponctuelles, pour un besoin précis ou pour offrir.` |
| `offers.conditions.title` | text | `Bon à savoir avant de réserver` |
| `offers.conditions.items` | list | cinq lignes ci-dessous |
| `offers.cta.title` | text | `Tu hésites ? On en parle 20 minutes.` |
| `offers.cta.button` | text | `Appel découverte offert` |

`{date}` est remplacé par la date de `pricing.launchUntil` écrite en toutes
lettres (« 30 avril 2027 »).

Lignes par défaut de `offers.conditions.items` (`US-46`) :

1. `Les packs, les cartes et les accompagnements se paient d'avance, par QR-facture.`
2. `L'annulation est gratuite jusqu'à 24 heures avant la séance. Passé ce délai, la séance est due.`
3. `Chaque pack et chaque carte a une durée de validité, indiquée sur la formule.`
4. `Circuit training : la séance est confirmée à partir de 4 inscrits 24 heures avant. En cas de pluie forte ou d'orage, elle est déplacée, pas perdue.`
5. `Les prix affichés sont ceux que tu paies. Les prestations ne sont pas prises en charge par les assurances complémentaires.`

La grille 2027 dit « tarifs hors TVA » parce que l'activité est exonérée. La
ligne 5 le dit du point de vue de la cliente. Sa formulation exacte relève
d'une fiduciaire et se corrige dans le back-office.

### 8.3 Groupe « À propos »

| Clé | Type | Défaut |
|---|---|---|
| `about.hero.eyebrow` | text | `À propos` |
| `about.hero.title` | text | `De soignante à` |
| `about.hero.titleAccent` | text | `coach` |
| `about.hero.image` | image | vide |
| `about.timeline.step1Title` à `step4Title` | text | `L'hôpital`, `Le déclic`, `La formation`, `Aujourd'hui` |
| `about.timeline.step1Text` | longtext | `Huit années comme infirmière diplômée, en gériatrie et en soins palliatifs. J'y ai appris à observer, à écouter et à respecter un corps.` |
| `about.timeline.step2Text` | longtext | `J'ai voulu agir plus tôt : accompagner avant de devoir réparer. Le mouvement et l'alimentation sont devenus mon terrain.` |
| `about.timeline.step3Text` | longtext | `Je me suis formée au coaching sportif et à la nutrition, avec la même exigence que pour mon premier métier.` |
| `about.timeline.step4Text` | longtext | `Je t'accompagne en salle à Cugy, en extérieur et en ligne, à ton rythme.` |
| `about.quote` | text | `Ton corps, ton histoire, ton rythme.` |
| `about.values.title1`, `title2`, `title3` | text | `Écoute`, `Rigueur`, `Bienveillance` |
| `about.values.text1` | longtext | `Je pars de toi : ton histoire, tes contraintes, ton énergie du moment.` |
| `about.values.text2` | longtext | `Des protocoles clairs, un suivi précis, la sécurité du mouvement d'abord.` |
| `about.values.text3` | longtext | `Aucun jugement, aucune culpabilité. On avance sans se comparer.` |
| `about.credentials` | list | `Infirmière diplômée` / `Fitness Trainer certifiée FITSPRO` / `Conseillère en nutrition` |
| `about.gallery.image1` à `image4` | image | vides |
| `about.cta.title` | text | `On se rencontre ?` |

Les textes du parcours reprennent ceux du site actuel. Élodie les relit avant
la mise en ligne.

### 8.4 Groupe « Contact »

| Clé | Type | Défaut |
|---|---|---|
| `contactPage.title` | text | `Parlons de tes` |
| `contactPage.titleAccent` | text | `objectifs` |
| `contactPage.intro` | longtext | `Une question, une envie, un doute ? Écris-moi, je te réponds personnellement.` |
| `contactPage.topics` | list | `Coaching sportif` / `Nutrition` / `Hybride` / `Atelier ou séance d'entreprise` / `Bon cadeau` / `Autre` |
| `contactPage.successText` | longtext | `Merci, ton message est bien parti. Je te réponds dès que possible.` |
| `contactPage.discoveryTitle` | text | `Appel découverte de 20 minutes, offert` |
| `contactPage.discoveryText` | longtext | `On fait connaissance, on parle de tes objectifs et on voit si on a envie de travailler ensemble. Sans engagement.` |
| `contactPage.discoveryCta` | text | `Planifier mon appel` |
| `contactPage.mapEmbedUrl` | text | vide |

### 8.5 Groupe « Réservation »

| Clé | Type | Défaut |
|---|---|---|
| `booking.title` | text | `Réserve ta` |
| `booking.titleAccent` | text | `séance` |
| `booking.subtitle` | longtext | `Choisis ta formule, puis un créneau ou envoie ta demande.` |
| `booking.slotNote` | longtext | `Ta demande de créneau est confirmée par e-mail par Élodie.` |
| `booking.requestNote` | longtext | `Les packs et les accompagnements se paient d'avance. Envoie ta demande, Élodie te recontacte pour fixer le départ.` |
| `booking.successTitle` | text | `Ta demande est envoyée` |
| `booking.successText` | longtext | `Un e-mail de confirmation vient de partir. Élodie te recontacte pour valider la suite.` |

### 8.6 Groupe « Pages légales »

| Clé | Type | Plan du document par défaut |
|---|---|---|
| `legal.mentions` | richtext | Éditrice (Élodie Duhayon, coach sportive et conseillère en nutrition, indépendante). Hébergement (Infomaniak Network SA, rue Eugène-Marziano 25, 1227 Les Acacias, Genève). Propriété intellectuelle. Responsabilité. Droit applicable (droit suisse, for à Lausanne) |
| `legal.privacy` | richtext | Responsable du traitement. Données collectées (identité, contact, réservation, newsletter si activée). Finalités. Base légale. Durées de conservation. Destinataires et hébergement en Suisse. Mesure d'audience sans cookie, seulement si elle est activée. Tes droits. Contact |
| `legal.cgv` | richtext | Objet. Prestations (en salle à Cugy, en extérieur, en ligne). Tarifs (prix affichés sur le site, tarif de lancement acquis pour la durée de l'accompagnement). Paiement d'avance par QR-facture. Validité des packs et des cartes. Annulation gratuite jusqu'à 24 heures avant. Circuit training (4 inscrits, report en cas d'orage). Absence de prise en charge par les assurances complémentaires. Santé et responsabilité. Propriété des programmes. Litiges |

Chaque défaut est un document de texte riche (`specs/05 §7`) fait de titres
de niveau 2 et de paragraphes, un titre par élément du plan. Les CGV ne
reprennent pas le « paiement à 10 jours » du code actuel.

## 9. Accessibilité

| Sujet | Règle |
|---|---|
| Contrastes | seules les associations « oui » de la section 3.1 servent à du texte courant. Un texte sur photo repose sur un voile `ink` d'au moins 55 % |
| Focus | tout élément interactif a un contour de 2 px `terracotta-deep` (ou `rose-light` sur fond sombre) décalé de 2 px, par `:focus-visible`. Aucun `outline: none` sans remplacement |
| Clavier | menu mobile et `FamilyTabs` sont des listes de liens atteignables par `Tab`. `Échap` ferme le menu. La FAQ repose sur `<details>`, activable au clavier nativement |
| Lien d'évitement | premier élément focalisable de chaque page, vers `#contenu` |
| Titres | un seul `<h1>` par page, niveaux sans saut |
| Images | `alt` descriptif pour une photo porteuse de sens, `alt=""` pour un fond de scène |
| Formulaires | chaque champ a un `<label>` visible. Erreurs en `role="alert"`, succès en `role="status"` |
| Mouvement | `prefers-reduced-motion` coupe tout (4.5). Aucun contenu ne dépend d'une animation pour être lu |
| Cibles | 48 px de haut au moins pour les boutons et les liens de menu sur mobile |
| Défilement | `scroll-behavior: smooth` sur `<html>`, remis à `auto` sous `prefers-reduced-motion` |

## 10. Tests

| Fichier | Vérifie |
|---|---|
| `tests/unit/motion-math.test.ts` | la table de 4.6 |
| `tests/unit/site-nav.test.ts` | `buildNav` : quatre entrées sans Blog quand `feature.blog` vaut `false`, cinq sinon |
| `tests/unit/contact-links.test.ts` | `contactLinks` : téléphone vide sans lien `tel:`, e-mail en `mailto:`, Instagram invalide ignoré, `@compte` extrait de l'adresse |
| `tests/unit/settings-content.test.ts` | chaque clé de la section 8 existe dans `REGISTRY` avec son type. Aucune valeur par défaut ne contient `personal trainer`, `domicile`, `unsplash` ni `+41 00` (insensible à la casse) |

Contrôles sur le dépôt, lancés par `npm run check` au moyen d'un test
`tests/unit/source-rules.test.ts` qui parcourt `src/` :

| Motif recherché | Attendu |
|---|---|
| `background-attachment` | aucune occurrence |
| `images.unsplash.com` | aucune occurrence |
| `addEventListener("scroll"` ou `addEventListener('scroll'` | seulement dans `src/components/motion/MotionRoot.tsx` |
| `dangerouslySetInnerHTML` | seulement sous `src/app/(public)/blog/` |
| `Personal Trainer` | aucune occurrence |

Contrôles HTTP de `scripts/smoke.sh` (`specs/08 §6`), sur un serveur lancé
avec une base initialisée :

| Requête | Attendu |
|---|---|
| `GET /` | 200, contient `Coach sportive`, ne contient ni `Personal Trainer` ni `domicile` |
| `GET /offres`, `/offres/sport`, `/offres/nutrition`, `/offres/hybride` | 200 |
| `GET /offres/a-la-carte`, `/offres/inconnue` | 404 |
| `GET /services`, `/tarifs` | 308 vers `/offres` |
| `GET /nutrition` | 308 vers `/offres/nutrition` |
| `GET /blog` | 404 tant que `feature.blog` vaut `false` |
| `GET /a-propos`, `/contact`, `/reservation`, `/cgv`, `/mentions-legales`, `/confidentialite` | 200 |

## 11. Ce qu'un implémenteur doit garder en tête

- Un seul écouteur de défilement dans tout le site, celui de `MotionRoot`.
  Un composant qui veut bouger passe par `useMotionFrame`.
- Seuls `transform` et `opacity` s'animent. La ligne des étapes s'étire avec
  `scaleX`, pas avec `width`.
- Tout style d'animation est sous `[data-motion="on"]`. Sans cet attribut la
  page est complète, à hauteur naturelle, tous les mots visibles.
- Pas de texte blanc sur or rose : le bouton principal est en texte `ink`.
- Un réglage de contact vide n'affiche rien. Ne jamais remettre de valeur de
  repli pour un téléphone ou une adresse.
- Un titre à mot d'accent se compose de deux réglages (`…title` et
  `…titleAccent`). Les concaténer avec une espace, l'accent dans un `<em>`.
- `/offres/a-la-carte` n'est pas une page. La liste à la carte vit sur
  `/offres`.
- Les pages lisent `settings` et `catalog` côté serveur. Seuls `HeaderNav`,
  `ContactForm`, `CookieNotice`, `FamilyTabs`, `BookingFlow` et les
  composants de `motion/` sont des composants clients.
- Les images de repli sont des SVG du dépôt. Aucune photo externe, même
  provisoire.
