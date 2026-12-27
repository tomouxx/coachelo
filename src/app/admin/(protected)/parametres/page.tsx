import type { Metadata } from "next";
import { defsOf } from "@/components/admin/settings/load";
import ParametersScreen from "@/components/admin/settings/ParametersScreen";
import { requireAdminPage } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings/store";

export const metadata: Metadata = { title: "Paramètres" };

export default async function ParametersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [session, { onglet }, values, users] = await Promise.all([
    requireAdminPage(),
    searchParams,
    getSettings(),
    prisma.user.findMany({
      select: { id: true, email: true, name: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return (
    <ParametersScreen
      defs={defsOf(["Rubriques"])}
      values={values}
      session={session}
      accounts={users.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))}
      initialTab={typeof onglet === "string" ? onglet : undefined}
    />
  );
}
