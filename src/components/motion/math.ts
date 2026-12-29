// Calculs purs du moteur de mouvement (specs/06 §4.2). Aucun accès au DOM.

export function clamp01(x: number): number {
  if (Number.isNaN(x)) return 0;
  return Math.min(1, Math.max(0, x));
}

/** Décalage vertical en px d'un élément selon sa distance au centre de la fenêtre. */
export function parallaxOffset(rectTop: number, rectHeight: number, viewportH: number, speed: number): number {
  return (rectTop + rectHeight / 2 - viewportH / 2) * speed;
}

/**
 * Progression d'un bloc selon la position de son bord haut : 0 quand il est à
 * `start` hauteurs de fenêtre du haut de l'écran, 1 quand il arrive à `end`.
 */
export function enterProgress(rectTop: number, viewportH: number, start = 0.9, end = 0.4): number {
  return clamp01((start * viewportH - rectTop) / ((start - end) * viewportH));
}

export function heroScale(scrollY: number, viewportH: number, from = 1.15, to = 1, overVh = 0.8): number {
  return from - clamp01(scrollY / (viewportH * overVh)) * (from - to);
}

/**
 * Départ vif, arrivée douce : pour un bloc qui se pose. `power` vaut 1 pour un
 * trajet régulier, 3 pour une pose lente.
 */
export function easeOut(t: number, power = 3): number {
  return 1 - Math.pow(1 - clamp01(t), power);
}

export function activeIndex(progress: number, count: number): number {
  return Math.min(count - 1, Math.floor(progress * count));
}

/** Le mot d'indice i est révélé si i <= résultat. */
export function revealedCount(progress: number, count: number): number {
  return Math.floor(progress * count);
}

export function effectiveSpeed(speed: number, viewportW: number): number {
  return viewportW < 768 ? speed / 2 : speed;
}

/**
 * Rapproche `current` de `target` selon le temps écoulé, avec une constante de
 * temps `tauMs` : le même mouvement quelle que soit la fréquence d'affichage.
 */
export function smoothToward(current: number, target: number, dtMs: number, tauMs: number): number {
  if (tauMs <= 0 || dtMs <= 0) return dtMs <= 0 ? current : target;
  return current + (target - current) * (1 - Math.exp(-dtMs / tauMs));
}

/**
 * Facteur d'échelle écrit dans un style, arrondi à quatre décimales. Deux
 * décimales ne suffisent pas : sur une photo large de 1440 px, un pas de 0,01
 * déplace chaque bord de 7 px et le zoom avance par à-coups.
 */
export function round4(x: number): number {
  return Math.round(x * 10000) / 10000;
}

/** Valeur écrite dans un style, arrondie à deux décimales (specs/06 §4.3). */
export function round2(x: number): number {
  return Math.round(x * 100) / 100;
}
