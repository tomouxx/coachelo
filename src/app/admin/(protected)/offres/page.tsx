import type { Metadata } from "next";
import OffersScreen from "@/components/admin/offers/OffersScreen";
import { loadMediaLibrary } from "@/components/admin/settings/load";
import { getAdminCatalog } from "@/lib/catalog/admin-views";
import { getPricingContext } from "@/lib/catalog/queries";
import { getSettings } from "@/lib/settings/store";

export const metadata: Metadata = { title: "Offres" };

export default async function OffersPage() {
  const [families, pricing, settings, library] = await Promise.all([
    getAdminCatalog(),
    getPricingContext(),
    getSettings(),
    loadMediaLibrary(),
  ]);
  const placeLabels = {
    GYM: settings["places.gym"] ?? "",
    OUTDOOR: settings["places.outdoor"] ?? "",
    ONLINE: settings["places.online"] ?? "",
  };
  return <OffersScreen families={families} pricing={pricing} placeLabels={placeLabels} library={library} />;
}
