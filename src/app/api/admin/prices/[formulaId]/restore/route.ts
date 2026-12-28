// Restauration d'un prix de l'historique : specs/05 §4.6.
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/session";
import { restorePrice } from "@/lib/catalog/admin-prices";
import { handle, json, parseJson } from "@/lib/http/handler";

const restoreInput = z.strictObject({ historyId: z.string() });

export const POST = handle(async (req, ctx) => {
  const session = await requireAdminApi(req);
  const { formulaId } = await ctx.params;
  const { historyId } = await parseJson(req, restoreInput);
  return json(await restorePrice(formulaId, historyId, session.email));
});
