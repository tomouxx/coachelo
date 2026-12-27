import type { MediaFile } from "@prisma/client";
import { z } from "zod";

// Forme d'un média dans les réponses du back-office (specs/05 §8.3).

export const MAX_ALT_LENGTH = 190;

export const altInput = z.strictObject({
  alt: z.string().trim().max(MAX_ALT_LENGTH),
});

export interface MediaView {
  id: string;
  url: string;
  mime: string;
  width: number;
  height: number;
  size: number;
  alt: string;
  createdAt: string;
}

export function toMediaView(m: MediaFile): MediaView {
  return {
    id: m.id,
    url: `/media/${m.id}`,
    mime: m.mime,
    width: m.width,
    height: m.height,
    size: m.size,
    alt: m.alt,
    createdAt: m.createdAt.toISOString(),
  };
}
