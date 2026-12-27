// Modification et suppression d'une offre : specs/05 §3.3.
import { requireAdminApi } from "@/lib/auth/session";
import { deleteOffer, offerPatch, updateOffer } from "@/lib/catalog/admin";
import { handle, json, parseJson } from "@/lib/http/handler";

export const PATCH = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  return json(await updateOffer(id, await parseJson(req, offerPatch)));
});

export const DELETE = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  await deleteOffer(id);
  return json({ ok: true });
});
