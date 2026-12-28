import { prisma } from "@/lib/db";
import { isBlogEnabled } from "@/lib/blog";
import { notFound } from "next/navigation";
import EditPostClient from "./EditPostClient";

export const metadata = { title: "Modifier l'article" };

export const dynamic = "force-dynamic";

export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isBlogEnabled())) notFound();
  const { id } = await params;
  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) notFound();

  return (
    <EditPostClient
      post={{
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt || "",
        coverUrl: post.coverUrl || "",
        category: post.category || "",
        content: post.content,
        published: post.published,
        readingMin: post.readingMin
      }}
    />
  );
}
