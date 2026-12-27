# Journal des décisions d'implémentation

Une ligne datée par décision prise devant une spec ambiguë ou une API qui diffère de ce que la spec suppose.

- 2026-12-27 · T0.1 · `@tiptap/extension-image` 2.27.3 reste installé hors du tableau de `specs/00 §4.12` : le blog conservé (`BlogEditor`) l'importe.
- 2026-12-27 · T0.1 · `npm run check` ne peut être vert qu'à partir de T0.4 (le code à supprimer importe `next-auth`) et de T0.3 (`npm test`) : T0.1 à T0.3 sont vérifiées par leur seul critère « Terminé quand ».
- 2026-12-27 · T0.4 · Les anciennes routes d'API (`bookings`, `availability`, `contact`, `newsletter`, `testimonials`, `availability-*`, `blog`) sont supprimées avec les routes obsolètes : elles importaient les modules retirés et seront recréées par T3.3, T3.4 et T4.7.
- 2026-12-27 · T0.4 · Les anciens composants (`Header`, `Footer`, `CookieBanner`, `BookingForm`, `admin/Sidebar`) et `prisma/seed.ts` sont supprimés : sans usage après le squelette, recréés par T5.1, T1.3 et T2.3.
- 2026-12-27 · T0.4 · `next-env.d.ts` est ignoré par git : Next.js 16 le régénère avec des imports de `.next/types`, absents d'un dépôt neuf, ce qui casserait `npm run typecheck`. Pour la même raison, le code type `params` explicitement (`Promise<{ … }>`) au lieu du type global `PageProps`, qui n'existe qu'après `next build` ou `next typegen`.
- 2026-12-27 · T0.4 · L'interrupteur du blog est la constante provisoire `BLOG_ENABLED` de `src/lib/blog.ts`, à remplacer par `flag(settings, "feature.blog")` (U1b). Les écrans du blog appellent déjà `/api/admin/blog`.
- 2026-12-27 · T0.5 · Les jetons typographiques de `specs/06 §3.2` sont des classes `type-<jeton>` de `globals.css` (`type-display`, `type-h2` … `type-label`), qui portent leur taille mobile et leur taille bureau (1024 px) : un seul nom par jeton au lieu de deux tailles Tailwind. Les composants de base sont `btn-primary`, `btn-secondary-dark`, `btn-secondary-light`, `card`, `field`, `container-site` et `family-<accent>`.
- 2026-12-27 · T0.5 · Les couleurs `brand-*` de l'ancien code disparaissent. Le blog masqué garde ses classes `container-editorial`, `eyebrow`, `section-title` et `prose-editorial`, redéfinies sur les nouveaux jetons.
- 2026-12-27 · T1.5 · `formatDay(day, "long")` garde la sortie d'`Intl` pour `fr-CH` (« vendredi, 30 avril 2027 », avec virgule) : `specs/04 §2.2` ne chiffre que le style court.
- 2026-12-27 · T1.5 · `InvalidDay`, absente de `specs/07 §5.3`, est une classe locale de `src/lib/time/zurich.ts` (400, code `InvalidDay`) pour garder le module sans dépendance.
