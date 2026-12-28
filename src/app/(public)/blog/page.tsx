import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { isBlogEnabled } from "@/lib/blog";
import Link from "next/link";
import Image from "next/image";
import { Backdrop } from "@/components/motion/Backdrop";
import { Parallax } from "@/components/motion/Parallax";
import { formatDay, utcToZurich } from "@/lib/time/zurich";

export const metadata = { title: "Blog · Conseils sport & nutrition" };
export const dynamic = "force-dynamic";

export default async function BlogPage() {
  if (!(await isBlogEnabled())) notFound();
  const posts = await prisma.blogPost.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" } });

  const pageTitle = "Conseils sport & nutrition";
  const emptyText = "Les premiers articles arrivent bientôt. Reviens vite !";

  return (
    <>
      <section className="relative overflow-hidden">
        <Backdrop />
        <Parallax speed={-0.08} className="container-editorial relative pt-20 pb-12 text-center">
          <p className="eyebrow">Journal</p>
          <h1 className="section-title mt-3">{pageTitle}</h1>
        </Parallax>
      </section>

      <section className="container-editorial pb-24">
        {posts.length === 0 ? (
          <p className="text-center text-taupe py-20">{emptyText}</p>
        ) : (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <Link key={p.id} href={`/blog/${p.slug}`} className="group block bg-white rounded-card overflow-hidden shadow-card">
                {p.coverUrl && (
                  <div className="relative aspect-video">
                    <Image src={p.coverUrl} alt={p.title} fill className="object-cover" />
                  </div>
                )}
                <div className="p-6">
                  {p.category && <p className="eyebrow">{p.category}</p>}
                  <h3 className="mt-2 font-display text-xl font-semibold group-hover:text-terracotta-deep transition">{p.title}</h3>
                  <p className="mt-2 text-sm text-taupe line-clamp-3">{p.excerpt}</p>
                  {p.publishedAt && (
                    <p className="mt-4 text-xs text-taupe">{formatDay(utcToZurich(p.publishedAt).day, "long")} · {p.readingMin} min</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
