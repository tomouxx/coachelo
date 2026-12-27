import type { Metadata } from "next";
import IdentityScreen from "@/components/admin/settings/IdentityScreen";
import { defsOf, loadMediaLibrary } from "@/components/admin/settings/load";
import { flag, getSettings } from "@/lib/settings/store";

export const metadata: Metadata = { title: "Identité" };

export default async function IdentityPage() {
  const [values, library] = await Promise.all([getSettings(), loadMediaLibrary()]);
  return (
    <IdentityScreen
      defs={defsOf(["Identité"])}
      values={values}
      library={library}
      blogEnabled={flag(values, "feature.blog")}
    />
  );
}
