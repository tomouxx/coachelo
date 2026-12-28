import { prisma } from "@/lib/db";

// Témoignages publiés de la page d'accueil (specs/06 §5, scène 7), dans
// l'ordre du back-office. Un témoignage non publié n'est jamais lu ici.

export function getPublishedTestimonials(limit: number) {
  return prisma.testimonial.findMany({
    where: { published: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    take: limit,
    select: { id: true, name: true, program: true, quote: true },
  });
}
