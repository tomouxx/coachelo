import type { BlogPost } from "@prisma/client";
import { prisma } from "@/lib/db";
import { flag, getSettings } from "@/lib/settings/store";

/** Interrupteur du blog masqué (specs/07 §6), lu dans le réglage `feature.blog`. */
export async function isBlogEnabled(): Promise<boolean> {
  return flag(await getSettings(), "feature.blog");
}

/** Article publié de ce slug, ou `null` : un brouillon n'est jamais rendu (specs/07 §3.1). */
export async function getPublishedPost(slug: string): Promise<BlogPost | null> {
  return prisma.blogPost.findFirst({ where: { slug, published: true } });
}
