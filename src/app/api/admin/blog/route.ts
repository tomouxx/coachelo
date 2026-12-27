// Articles du blog masqué : specs/07 §6.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { handle, json, parseJson } from "@/lib/http/handler";
import { assertBlogEnabled, postInput, uniqueSlug } from "./schema";

export const GET = handle(async (req) => {
  await requireAdminApi(req);
  await assertBlogEnabled();
  const posts = await prisma.blogPost.findMany({
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 200,
  });
  return json(posts);
});

export const POST = handle(async (req) => {
  await requireAdminApi(req);
  await assertBlogEnabled();
  const input = await parseJson(req, postInput);
  const post = await prisma.blogPost.create({
    data: {
      ...input,
      slug: await uniqueSlug(input.title),
      coverUrl: input.coverUrl ?? null,
      category: input.category || null,
      publishedAt: input.published ? new Date() : null,
    },
  });
  return json(post, 201);
});
