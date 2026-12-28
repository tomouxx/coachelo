import type { Metadata } from "next";
import PricesScreen from "@/components/admin/prices/PricesScreen";
import { placeLabels } from "@/components/offers/actions";
import { getAdminCatalog } from "@/lib/catalog/admin-views";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings/store";

export const metadata: Metadata = { title: "Tarifs" };

export default async function PricesPage() {
  const [families, settings, users] = await Promise.all([
    getAdminCatalog(),
    getSettings(),
    prisma.user.findMany({ select: { email: true, name: true } }),
  ]);
  const names = Object.fromEntries(users.map((u) => [u.email, u.name]));
  return <PricesScreen families={families} launchUntil={settings["pricing.launchUntil"] ?? ""} names={names} places={placeLabels(settings)} />;
}
