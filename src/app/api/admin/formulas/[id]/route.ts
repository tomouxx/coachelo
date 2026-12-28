// Modification et suppression d'une formule : specs/05 §3.3.
import { requireAdminApi } from "@/lib/auth/session";
import { deleteFormula, formulaPatch, updateFormula } from "@/lib/catalog/admin";
import { handle, json, parseJson } from "@/lib/http/handler";

export const PATCH = handle(async (req, ctx) => {
  const session = await requireAdminApi(req);
  const { id } = await ctx.params;
  return json(await updateFormula(id, await parseJson(req, formulaPatch), session.email));
});

export const DELETE = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  await deleteFormula(id);
  return json({ ok: true });
});
