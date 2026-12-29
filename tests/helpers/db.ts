import { prisma } from "@/lib/db";

export { prisma };

/** Vide toutes les tables, enfants avant parents. */
export async function resetDb(): Promise<void> {
  await prisma.$transaction([
    prisma.bookingBucket.deleteMany(),
    prisma.booking.deleteMany(),
    prisma.priceHistory.deleteMany(),
    prisma.formula.deleteMany(),
    prisma.offer.deleteMany(),
    prisma.offerFamily.deleteMany(),
    prisma.availabilityRule.deleteMany(),
    prisma.availabilityException.deleteMany(),
    prisma.setting.deleteMany(),
    prisma.mediaFile.deleteMany(),
    prisma.testimonial.deleteMany(),
    prisma.contactMessage.deleteMany(),
    prisma.newsletterSubscriber.deleteMany(),
    prisma.rateLimit.deleteMany(),
    prisma.blogPost.deleteMany(),
    prisma.audienceDay.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}
