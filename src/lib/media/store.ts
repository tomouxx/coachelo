import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { REGISTRY } from "@/lib/settings/registry";
import { MediaInUse, MediaTooLarge, UnsupportedMedia } from "@/lib/http/errors";
import { sniffImage } from "./sniff";

// Stockage des médias hors de public/ (specs/05 §8.3 à §8.5).

export const MAX_UPLOAD_BYTES = 4_194_304;

const ID_RE = /^[a-f0-9]{24}$/;
const STORED_NAME_RE = /^[a-f0-9]{24}\.(png|jpg|webp)$/;

export interface SavedMedia {
  id: string;
  url: string;
  mime: string;
  width: number;
  height: number;
  size: number;
  alt: string;
}

/**
 * Dossier des fichiers, lu dans `getEnv()` seul. Le commentaire `turbopackIgnore`
 * évite que Turbopack trace tout le projet pour ce chemin dynamique.
 */
function uploadDir(): string {
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), getEnv().UPLOAD_DIR);
}

/** Chemin d'un fichier stocké, même exclusion du traçage. */
function storedPath(storedName: string): string {
  return path.join(/* turbopackIgnore: true */ uploadDir(), storedName);
}

export function mediaUrl(id: string | null | undefined): string | null {
  return id ? `/media/${id}` : null;
}

/** Reconnaît, écrit puis enregistre une image (specs/05 §8.3, étapes 3 à 8). */
export async function saveUpload(input: { bytes: Uint8Array; alt?: string; by: string }): Promise<SavedMedia> {
  const { bytes, by } = input;
  if (bytes.length > MAX_UPLOAD_BYTES) throw new MediaTooLarge();
  const sniffed = sniffImage(bytes);
  if (!sniffed) throw new UnsupportedMedia();

  const id = randomBytes(12).toString("hex");
  const storedName = `${id}.${sniffed.ext}`;
  const target = storedPath(storedName);
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(`${target}.tmp`, bytes);
  await rename(`${target}.tmp`, target);

  const alt = (input.alt ?? "").trim();
  try {
    await prisma.mediaFile.create({
      data: {
        id,
        storedName,
        mime: sniffed.mime,
        size: bytes.length,
        width: sniffed.width,
        height: sniffed.height,
        alt,
        createdBy: by,
      },
    });
  } catch (err) {
    await rm(target, { force: true });
    throw err;
  }
  return { id, url: `/media/${id}`, mime: sniffed.mime, width: sniffed.width, height: sniffed.height, size: bytes.length, alt };
}

/** Octets et type d'un média, ou `null` à chaque étape refusée de specs/05 §8.4. */
export async function readMedia(id: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; mime: string } | null> {
  if (!ID_RE.test(id)) return null;
  const media = await prisma.mediaFile.findUnique({ where: { id } });
  if (!media || !STORED_NAME_RE.test(media.storedName)) return null;
  try {
    const bytes = await readFile(storedPath(media.storedName));
    return { bytes: new Uint8Array(bytes), mime: media.mime };
  } catch {
    return null;
  }
}

/** Emplacements qui utilisent un média : familles, offres et réglages de type image. */
export async function findMediaUsage(id: string): Promise<string[]> {
  const imageDefs = REGISTRY.filter((d) => d.type === "image");
  const [families, offers, settings] = await Promise.all([
    prisma.offerFamily.findMany({ where: { imageId: id }, select: { name: true } }),
    prisma.offer.findMany({ where: { imageId: id }, select: { name: true } }),
    prisma.setting.findMany({
      where: { value: id, key: { in: imageDefs.map((d) => d.key) } },
      select: { key: true },
    }),
  ]);
  const labels = new Map(imageDefs.map((d) => [d.key, `${d.group}, ${d.label}`]));
  return [
    ...families.map((f) => `famille ${f.name}`),
    ...offers.map((o) => `offre ${o.name}`),
    ...settings.map((s) => labels.get(s.key) ?? s.key),
  ];
}

/** Supprime la ligne puis le fichier. Un média utilisé lève `MediaInUse`. */
export async function deleteMedia(id: string): Promise<void> {
  const usage = await findMediaUsage(id);
  if (usage.length > 0) throw new MediaInUse(usage);
  const media = await prisma.mediaFile.delete({ where: { id } });
  if (STORED_NAME_RE.test(media.storedName)) {
    await rm(storedPath(media.storedName), { force: true });
  }
}
