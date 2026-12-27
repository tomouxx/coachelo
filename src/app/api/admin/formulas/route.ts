// Création d'une formule : specs/05 §3.3.
import { requireAdminApi } from "@/lib/auth/session";
import { createFormula, formulaCreate } from "@/lib/catalog/admin";
import { handle, json, parseJson } from "@/lib/http/handler";

export const POST = handle(async (req) => {
  await requireAdminApi(req);
  return json(await createFormula(await parseJson(req, formulaCreate)), 201);
});
