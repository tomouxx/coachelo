/* eslint-disable @next/next/no-img-element -- images servies sans optimisation (specs/06 §7) */

// Monogramme d'Élodie (public/monogramme-site.png, 192 px, fond transparent).
// Décoratif : il accompagne toujours le nom écrit en toutes lettres, d'où
// son texte alternatif vide.

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <img
      src="/monogramme-site.png"
      width={192}
      height={191}
      alt=""
      decoding="async"
      className={`aspect-square w-auto shrink-0 ${className}`}
    />
  );
}
