import { getPublishedPost, isBlogEnabled } from "@/lib/blog";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { formatDay, utcToZurich } from "@/lib/time/zurich";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  if (!(await isBlogEnabled())) return {};
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) return { title: "Article introuvable" };
  return { title: post.title, description: post.excerpt };
}

export default async function BlogArticle({ params }: Props) {
  if (!(await isBlogEnabled())) notFound();
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) return notFound();

  return (
    <article className="container-editorial py-20">
      <Link href="/blog" className="text-sm text-terracotta-deep">← Retour au blog</Link>

      <Parallax as="header" speed={-0.06} className="mt-8 text-center max-w-3xl mx-auto">
        {post.category && <p className="eyebrow">{post.category}</p>}
        <h1 className="mt-3 type-display font-display text-ink">
          {post.title}
        </h1>
        <p className="mt-5 text-taupe">
          {post.publishedAt && formatDay(utcToZurich(post.publishedAt).day, "long")} · {post.readingMin} min de lecture
        </p>
      </Parallax>

      {post.coverUrl && (
        <RevealBlock from="scale">
          <div className="relative aspect-video max-w-4xl mx-auto mt-10 rounded-card overflow-hidden">
            <Image src={post.coverUrl} alt={post.title} fill className="object-cover" />
          </div>
        </RevealBlock>
      )}

      {/* Seule exception à l'interdiction du HTML brut (specs/07 §6) : contenu saisi
          par un compte du back-office. À convertir en texte riche avant de réactiver le blog. */}
      <div
        className="prose-editorial mt-12"
        dangerouslySetInnerHTML={{ __html: post.content }}
      />
    </article>
  );
}
