// Modification et suppression d'un article du blog masqué : specs/07 §6.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { NotFound } from "@/lib/http/errors";
import { handle, json, parseJson } from "@/lib/http/handler";
import { assertBlogEnabled, postPatch } from "../schema";

async function load(id: string) {
  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) throw new NotFound();
  return post;
}

export const PATCH = handle(async (req, ctx) => {
  await requireAdminApi(req);
  await assertBlogEnabled();
  const { id } = await ctx.params;
  const patch = await parseJson(req, postPatch);
  const current = await load(id);
  const publishedAt =
    patch.published === undefined ? undefined : patch.published ? (current.publishedAt ?? new Date()) : null;
  const post = await prisma.blogPost.update({
    where: { id },
    data: { ...patch, category: patch.category === "" ? null : patch.category, publishedAt },
  });
  return json(post);
});

export const DELETE = handle(async (req, ctx) => {
  await requireAdminApi(req);
  await assertBlogEnabled();
  const { id } = await ctx.params;
  await load(id);
  await prisma.blogPost.delete({ where: { id } });
  return json({ ok: true });
});
