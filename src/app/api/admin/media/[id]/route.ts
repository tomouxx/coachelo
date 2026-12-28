// Description et suppression d'un média : specs/05 §8.5.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { NotFound } from "@/lib/http/errors";
import { handle, json, parseJson } from "@/lib/http/handler";
import { deleteMedia } from "@/lib/media/store";
import { altInput, toMediaView } from "../view";

/** Vérifie l'existence avant d'écrire, sans erreur Prisma journalisée. */
async function assertExists(id: string): Promise<void> {
  if (!(await prisma.mediaFile.findUnique({ where: { id }, select: { id: true } }))) throw new NotFound();
}

export const PATCH = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  const { alt } = await parseJson(req, altInput);
  await assertExists(id);
  const media = await prisma.mediaFile.update({ where: { id }, data: { alt } });
  return json(toMediaView(media));
});

export const DELETE = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  await assertExists(id);
  await deleteMedia(id);
  return json({ ok: true });
});
