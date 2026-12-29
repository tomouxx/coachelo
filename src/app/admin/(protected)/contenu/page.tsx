import type { Metadata } from "next";
import ContentScreen from "@/components/admin/settings/ContentScreen";
import { CONTENT_GROUPS, defsOf, loadMediaLibrary } from "@/components/admin/settings/load";
import { getAdminCatalog } from "@/lib/catalog/admin-views";
import { getSettings } from "@/lib/settings/store";

export const metadata: Metadata = { title: "Contenu du site" };

export default async function ContentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ onglet }, values, library, families] = await Promise.all([
    searchParams,
    getSettings(),
    loadMediaLibrary(),
    getAdminCatalog(),
  ]);
  return (
    <ContentScreen
      defs={defsOf(CONTENT_GROUPS)}
      values={values}
      library={library}
      families={families}
      initialTab={typeof onglet === "string" ? onglet : undefined}
    />
  );
}
