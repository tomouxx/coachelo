import type { MetadataRoute } from "next";
import { publicPaths } from "@/components/site/page-links";
import { getCatalog } from "@/lib/catalog/queries";
import { isBlogEnabled, listPublishedSlugs } from "@/lib/blog";
import { getEnv } from "@/lib/env";

// Plan du site : chemins publics visibles (specs/06 §1, règle 5).

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [enabled, catalog] = await Promise.all([isBlogEnabled(), getCatalog()]);
  const slugs = enabled ? await listPublishedSlugs() : [];
  const base = getEnv().SITE_URL.replace(/\/+$/, "");
  return publicPaths(catalog, { enabled, slugs }).map((path) => ({
    url: `${base}${path}`,
  }));
}
