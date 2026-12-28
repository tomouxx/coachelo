import type { Metadata } from "next";
import ContentScreen from "@/components/admin/settings/ContentScreen";
import { CONTENT_GROUPS, defsOf, loadMediaLibrary } from "@/components/admin/settings/load";
import { getSettings } from "@/lib/settings/store";

export const metadata: Metadata = { title: "Contenu du site" };

export default async function ContentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ onglet }, values, library] = await Promise.all([searchParams, getSettings(), loadMediaLibrary()]);
  return (
    <ContentScreen
      defs={defsOf(CONTENT_GROUPS)}
      values={values}
      library={library}
      initialTab={typeof onglet === "string" ? onglet : undefined}
    />
  );
}
