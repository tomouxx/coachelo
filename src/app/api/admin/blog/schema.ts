import { z } from "zod";
import { isBlogEnabled } from "@/lib/blog";
import { prisma } from "@/lib/db";
import { NotFound } from "@/lib/http/errors";

// Blog masqué, conservé sans être revu (specs/07 §6). `content` reste du HTML.

const fields = {
  title: z.string().trim().min(2).max(190),
  excerpt: z.string().max(500),
  content: z.string().min(5).max(90_000),
  coverUrl: z.url().max(190).nullable(),
  category: z.string().trim().max(80).nullable(),
  readingMin: z.number().int().min(1).max(60),
  published: z.boolean(),
};

export const postInput = z.object({
  ...fields,
  excerpt: fields.excerpt.default(""),
  coverUrl: fields.coverUrl.optional(),
  category: fields.category.optional(),
  readingMin: fields.readingMin.default(4),
  published: fields.published.default(false),
});

export const postPatch = z.object(fields).partial();

/** Rubrique désactivée : la route répond comme si elle n'existait pas. */
export async function assertBlogEnabled(): Promise<void> {
  if (!(await isBlogEnabled())) throw new NotFound();
}

function slugify(title: string): string {
  const base = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return base || "article";
}

/** Slug libre tiré du titre : `titre`, puis `titre-2`, `titre-3`… */
export async function uniqueSlug(title: string): Promise<string> {
  const base = slugify(title);
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await prisma.blogPost.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
}
