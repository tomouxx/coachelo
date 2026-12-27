import type { Catalog } from "@/lib/catalog/types";
import type { Settings } from "@/lib/settings/types";
import { plainText } from "@/lib/utils";

// Liens et adresses calculés pour les pages de contenu (specs/06 §1, §6.4).

const MAP_PREFIX = "https://www.openstreetmap.org/export/embed.html";

/** Adresse de la carte OpenStreetMap, ou `null` si le réglage est vide ou d'une autre origine. */
export function mapEmbedUrl(s: Settings): string | null {
  const value = (s["contactPage.mapEmbedUrl"] ?? "").trim();
  return value.startsWith(MAP_PREFIX) ? value : null;
}

/** Sujet présélectionné par `?sujet=` : le libellé de la liste qui lui correspond, sinon "". */
export function initialTopic(topics: string[], sujet: string | string[] | undefined): string {
  const wanted = plainText(Array.isArray(sujet) ? (sujet[0] ?? "") : (sujet ?? ""));
  if (!wanted) return "";
  return topics.find((t) => plainText(t) === wanted) ?? "";
}

const STATIC_PATHS = [
  "/",
  "/offres",
  "/a-propos",
  "/contact",
  "/reservation",
  "/mentions-legales",
  "/confidentialite",
  "/cgv",
];

/**
 * Chemins publics visibles du plan du site : pages fixes, familles de type
 * `FAMILY` présentes dans le catalogue public, puis le blog et ses articles
 * publiés si `feature.blog` vaut `true`.
 */
export function publicPaths(catalog: Catalog, blog: { enabled: boolean; slugs: string[] }): string[] {
  const families = catalog.families.filter((f) => f.kind === "FAMILY").map((f) => `/offres/${f.slug}`);
  const posts = blog.enabled ? ["/blog", ...blog.slugs.map((slug) => `/blog/${slug}`)] : [];
  return [...STATIC_PATHS, ...families, ...posts];
}
