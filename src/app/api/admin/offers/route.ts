// Création d'une offre : specs/05 §3.3.
import { requireAdminApi } from "@/lib/auth/session";
import { createOffer, offerCreate } from "@/lib/catalog/admin";
import { handle, json, parseJson } from "@/lib/http/handler";

export const POST = handle(async (req) => {
  await requireAdminApi(req);
  return json(await createOffer(await parseJson(req, offerCreate)), 201);
});
