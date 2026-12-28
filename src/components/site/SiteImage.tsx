/* eslint-disable @next/next/no-img-element -- images servies sans optimisation (specs/06 §7) */
import { prisma } from "@/lib/db";
import { PHOTOS, type PhotoSlot } from "./photos";

// Image d'un emplacement du site (specs/06 §7). Par ordre de priorité :
// l'image téléversée, la photo de départ de l'emplacement, l'image de repli.

export type SiteImageFallback = "scene-dark" | "scene-light" | "portrait";

export interface SiteImageProps {
  mediaId: string | null | undefined;
  fallback: SiteImageFallback;
  /** Photo de départ affichée tant qu'aucune image n'est téléversée. */
  photo?: PhotoSlot;
  alt?: string;
  priority?: boolean;
  className?: string;
}

const FALLBACK_SIZE: Record<SiteImageFallback, { width: number; height: number }> = {
  "scene-dark": { width: 1600, height: 1000 },
  "scene-light": { width: 1600, height: 1000 },
  portrait: { width: 900, height: 1200 },
};

export async function SiteImage({ mediaId, fallback, photo, alt, priority = false, className }: SiteImageProps) {
  const loading = priority
    ? ({ loading: "eager", fetchPriority: "high" } as const)
    : ({ loading: "lazy" } as const);

  const media = mediaId
    ? await prisma.mediaFile.findUnique({
        where: { id: mediaId },
        select: { id: true, width: true, height: true, alt: true },
      })
    : null;

  if (media) {
    return (
      <img
        src={`/media/${media.id}`}
        width={media.width}
        height={media.height}
        alt={alt ?? media.alt}
        decoding="async"
        className={className}
        {...loading}
      />
    );
  }

  if (photo) {
    const p = PHOTOS[photo];
    return (
      <img
        src={p.src}
        width={p.width}
        height={p.height}
        alt={alt ?? p.alt}
        decoding="async"
        className={className}
        {...loading}
      />
    );
  }

  const size = FALLBACK_SIZE[fallback];
  return (
    <img
      src={`/placeholders/${fallback}.svg`}
      width={size.width}
      height={size.height}
      alt=""
      decoding="async"
      className={className}
      {...loading}
    />
  );
}
