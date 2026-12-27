// Plages hebdomadaires : specs/05 §5.2.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { handle, json, parseJson } from "@/lib/http/handler";
import { assertNoOverlap, assertRange, ruleInput, toRuleView } from "./schema";

export const GET = handle(async (req) => {
  await requireAdminApi(req);
  const rules = await prisma.availabilityRule.findMany({
    orderBy: [{ weekday: "asc" }, { startMin: "asc" }, { id: "asc" }],
  });
  return json(rules.map(toRuleView));
});

export const POST = handle(async (req) => {
  await requireAdminApi(req);
  const input = await parseJson(req, ruleInput);
  assertRange(input.startMin, input.endMin);
  await assertNoOverlap(input);
  const rule = await prisma.availabilityRule.create({ data: input });
  return json(toRuleView(rule), 201);
});
