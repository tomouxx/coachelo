import type { Metadata } from "next";
import { toExceptionView } from "@/app/api/admin/availability-exceptions/schema";
import { toRuleView } from "@/app/api/admin/availability-rules/schema";
import AvailabilityScreen from "@/components/admin/activity/AvailabilityScreen";
import { prisma } from "@/lib/db";
import { todayInZurich } from "@/lib/time/zurich";

export const metadata: Metadata = { title: "Disponibilités" };

export default async function AvailabilityPage() {
  const today = todayInZurich();
  const [rules, exceptions] = await Promise.all([
    prisma.availabilityRule.findMany({ orderBy: [{ weekday: "asc" }, { startMin: "asc" }, { id: "asc" }] }),
    prisma.availabilityException.findMany({
      where: { day: { gte: today } },
      orderBy: [{ day: "asc" }, { startMin: "asc" }, { id: "asc" }],
    }),
  ]);
  return <AvailabilityScreen rules={rules.map(toRuleView)} exceptions={exceptions.map(toExceptionView)} today={today} />;
}
