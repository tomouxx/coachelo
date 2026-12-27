// Enregistrement des prix en lot : specs/05 §4.4.
import { requireAdminApi } from "@/lib/auth/session";
import { pricesInput, savePrices } from "@/lib/catalog/admin-prices";
import { handle, json, parseJson } from "@/lib/http/handler";

export const PUT = handle(async (req) => {
  const session = await requireAdminApi(req);
  return json(await savePrices(await parseJson(req, pricesInput), session.email));
});
