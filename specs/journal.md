# Journal des décisions d'implémentation

Une ligne datée par décision prise devant une spec ambiguë ou une API qui diffère de ce que la spec suppose.

- 2026-12-27 · T0.1 · `@tiptap/extension-image` 2.27.3 reste installé hors du tableau de `specs/00 §4.12` : le blog conservé (`BlogEditor`) l'importe.
- 2026-12-27 · T0.1 · `npm run check` ne peut être vert qu'à partir de T0.4 (le code à supprimer importe `next-auth`) et de T0.3 (`npm test`) : T0.1 à T0.3 sont vérifiées par leur seul critère « Terminé quand ».
