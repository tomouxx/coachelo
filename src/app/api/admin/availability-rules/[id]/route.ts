// Modification, activation et suppression d'une plage : specs/05 §5.2.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { NotFound } from "@/lib/http/errors";
import { handle, json, parseJson } from "@/lib/http/handler";
import { assertNoOverlap, assertRange, rulePatch, toRuleView } from "../schema";

async function load(id: string) {
  const rule = await prisma.availabilityRule.findUnique({ where: { id } });
  if (!rule) throw new NotFound();
  return rule;
}

export const PATCH = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  const patch = await parseJson(req, rulePatch);
  const next = { ...toRuleView(await load(id)), ...patch };
  assertRange(next.startMin, next.endMin);
  await assertNoOverlap(next, id);
  const rule = await prisma.availabilityRule.update({
    where: { id },
    data: { weekday: next.weekday, startMin: next.startMin, endMin: next.endMin, active: next.active },
  });
  return json(toRuleView(rule));
});

export const DELETE = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  await load(id);
  await prisma.availabilityRule.delete({ where: { id } });
  return json({ ok: true });
});
