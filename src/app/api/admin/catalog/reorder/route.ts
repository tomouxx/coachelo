// Monter, descendre un élément du catalogue ou un témoignage : specs/05 §3.3.
import { requireAdminApi } from "@/lib/auth/session";
import { reorder, reorderInput } from "@/lib/catalog/admin";
import { handle, json, parseJson } from "@/lib/http/handler";

export const POST = handle(async (req) => {
  await requireAdminApi(req);
  return json(await reorder(await parseJson(req, reorderInput)));
});
