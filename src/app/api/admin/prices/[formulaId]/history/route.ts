// Historique des prix d'une formule : specs/05 §4.6.
import { requireAdminApi } from "@/lib/auth/session";
import { priceHistory } from "@/lib/catalog/admin-prices";
import { handle, json } from "@/lib/http/handler";

export const GET = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { formulaId } = await ctx.params;
  return json(await priceHistory(formulaId));
});
