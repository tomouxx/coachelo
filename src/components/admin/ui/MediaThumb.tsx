/* eslint-disable @next/next/no-img-element -- aperçus du back-office, servis sans optimisation (specs/06 §7) */

// Aperçu d'un média dans le back-office. Seul fichier de src/components/admin
// où `<img>` est permis : `SiteImage` lit la base et ne s'utilise pas côté client.

export default function MediaThumb({
  src,
  alt,
  className,
  lazy = false,
}: {
  src: string;
  alt: string;
  className?: string;
  lazy?: boolean;
}) {
  return <img src={src} alt={alt} className={className} loading={lazy ? "lazy" : undefined} />;
}
