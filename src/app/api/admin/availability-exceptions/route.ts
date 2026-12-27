// Exceptions datées : specs/05 §5.2.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { handle, json, parseJson } from "@/lib/http/handler";
import { todayInZurich } from "@/lib/time/zurich";
import { exceptionData, exceptionInput, toExceptionView } from "./schema";

/** Exceptions d'aujourd'hui et des jours suivants, par date. */
export const GET = handle(async (req) => {
  await requireAdminApi(req);
  const rows = await prisma.availabilityException.findMany({
    where: { day: { gte: todayInZurich() } },
    orderBy: [{ day: "asc" }, { startMin: "asc" }, { id: "asc" }],
  });
  return json(rows.map(toExceptionView));
});

export const POST = handle(async (req) => {
  await requireAdminApi(req);
  const data = exceptionData(await parseJson(req, exceptionInput));
  const row = await prisma.availabilityException.create({ data });
  return json(toExceptionView(row), 201);
});
