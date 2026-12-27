// Modification d'une famille : specs/05 §3.3.
import { requireAdminApi } from "@/lib/auth/session";
import { familyPatch, updateFamily } from "@/lib/catalog/admin";
import { handle, json, parseJson } from "@/lib/http/handler";

export const PATCH = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  return json(await updateFamily(id, await parseJson(req, familyPatch)));
});
