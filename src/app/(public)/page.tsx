import { AboutScene } from "@/components/site/home/AboutScene";
import { faqItems, familyCards, showTestimonials } from "@/components/site/home/content";
import { FaqScene } from "@/components/site/home/FaqScene";
import { FamiliesScene } from "@/components/site/home/FamiliesScene";
import { FinalCtaScene } from "@/components/site/home/FinalCtaScene";
import { HeroScene } from "@/components/site/home/HeroScene";
import { ManifestoScene } from "@/components/site/home/ManifestoScene";
import { NutritionScene } from "@/components/site/home/NutritionScene";
import { PlacesScene } from "@/components/site/home/PlacesScene";
import { StepsScene } from "@/components/site/home/StepsScene";
import { TestimonialsScene } from "@/components/site/home/TestimonialsScene";
import { discoveryHref } from "@/lib/catalog/bookable";
import { getCatalog } from "@/lib/catalog/queries";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings/store";

// Accueil en dix scènes (specs/06 §5), rendu côté serveur.

export const dynamic = "force-dynamic";

const MAX_TESTIMONIALS = 6;

export default async function Page() {
  const [s, catalog, testimonials] = await Promise.all([
    getSettings(),
    getCatalog(),
    prisma.testimonial.findMany({
      where: { published: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      take: MAX_TESTIMONIALS,
      select: { id: true, name: true, program: true, quote: true },
    }),
  ]);

  return (
    <>
      <HeroScene s={s} discoveryHref={discoveryHref(catalog.families)} />
      <ManifestoScene text={s["home.manifesto"] ?? ""} />
      <PlacesScene s={s} />
      <FamiliesScene s={s} families={familyCards(catalog)} />
      <NutritionScene s={s} />
      <AboutScene s={s} />
      {showTestimonials(s, testimonials) && (
        <TestimonialsScene eyebrow={s["home.testimonials.eyebrow"] ?? ""} items={testimonials} />
      )}
      <StepsScene s={s} />
      <FaqScene title={s["home.faq.title"] ?? ""} items={faqItems(s)} />
      <FinalCtaScene s={s} />
    </>
  );
}
