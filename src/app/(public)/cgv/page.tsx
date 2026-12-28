import { LegalPage } from "@/components/site/LegalPage";
import { getSettings } from "@/lib/settings/store";

// Conditions générales de vente (specs/06 §6.6).

export const dynamic = "force-dynamic";
export const metadata = { title: "Conditions générales de vente" };

export default async function Page() {
  const settings = await getSettings();
  return <LegalPage title="Conditions générales de vente" raw={settings["legal.cgv"]} />;
}
