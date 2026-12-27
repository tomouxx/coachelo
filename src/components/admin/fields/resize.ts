// Redimensionnement d'une image dans le navigateur avant envoi (specs/05 §8.1).

export interface ResizeOptions {
  maxWidth: number;
  keepAlpha: boolean;
  maxBytes: number;
}

export type ImageMode = "photo" | "logo";

export const RESIZE_MODES: Record<ImageMode, ResizeOptions> = {
  photo: { maxWidth: 2400, keepAlpha: false, maxBytes: 4 * 1024 * 1024 },
  logo: { maxWidth: 600, keepAlpha: true, maxBytes: 1024 * 1024 },
};

export const ACCEPTED_TYPES = "image/jpeg,image/png,image/webp";

export class ResizeError extends Error {}

/** Largeur et hauteur réduites pour ne pas dépasser `maxWidth`, sans agrandir. */
export function scaledSize(width: number, height: number, maxWidth: number): { width: number; height: number } {
  const scale = Math.min(1, maxWidth / width);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function resizeImage(
  file: File,
  o: ResizeOptions,
): Promise<{ blob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new ResizeError("Ce fichier n'est pas une image lisible.");
  }

  const { width, height } = scaledSize(bitmap.width, bitmap.height, o.maxWidth);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new ResizeError("Ce fichier n'est pas une image lisible.");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let blob = await toBlob(canvas, "image/webp", 0.82);
  if (!blob || blob.type !== "image/webp") {
    blob = o.keepAlpha ? await toBlob(canvas, "image/png") : await toBlob(canvas, "image/jpeg", 0.85);
  }
  if (!blob) throw new ResizeError("Ce fichier n'est pas une image lisible.");
  if (blob.size > o.maxBytes) throw new ResizeError("Image trop lourde après réduction.");
  return { blob, width, height };
}
