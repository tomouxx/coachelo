import type { MetadataRoute } from "next";
import { publicPaths } from "@/components/site/page-links";
import { getCatalog } from "@/lib/catalog/queries";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { flag, getSettings } from "@/lib/settings/store";

// Plan du site : chemins publics visibles (specs/06 §1, règle 5).

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, catalog] = await Promise.all([getSettings(), getCatalog()]);
  const enabled = flag(settings, "feature.blog");
  const posts = enabled
    ? await prisma.blogPost.findMany({ where: { published: true }, select: { slug: true } })
    : [];
  const base = getEnv().SITE_URL.replace(/\/+$/, "");
  return publicPaths(catalog, { enabled, slugs: posts.map((p) => p.slug) }).map((path) => ({
    url: `${base}${path}`,
  }));
}
