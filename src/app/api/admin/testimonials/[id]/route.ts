// Modification, publication et suppression d'un témoignage : specs/05 §5.4.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { NotFound } from "@/lib/http/errors";
import { handle, json, parseJson } from "@/lib/http/handler";
import { testimonialPatch, toTestimonialView } from "../view";

async function assertExists(id: string): Promise<void> {
  if (!(await prisma.testimonial.findUnique({ where: { id }, select: { id: true } }))) throw new NotFound();
}

export const PATCH = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  const data = await parseJson(req, testimonialPatch);
  await assertExists(id);
  return json(toTestimonialView(await prisma.testimonial.update({ where: { id }, data })));
});

export const DELETE = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  await assertExists(id);
  await prisma.testimonial.delete({ where: { id } });
  return json({ ok: true });
});
