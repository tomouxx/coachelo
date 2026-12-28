// Création d'un témoignage : specs/05 §5.4. L'ordre passe par catalog/reorder.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { handle, json, parseJson } from "@/lib/http/handler";
import { testimonialInput, toTestimonialView } from "./view";

export const POST = handle(async (req) => {
  await requireAdminApi(req);
  const input = await parseJson(req, testimonialInput);
  const last = await prisma.testimonial.aggregate({ _max: { sortOrder: true } });
  const row = await prisma.testimonial.create({
    data: { ...input, published: false, sortOrder: (last._max.sortOrder ?? -1) + 1 },
  });
  return json(toTestimonialView(row), 201);
});
