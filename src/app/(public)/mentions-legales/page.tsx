import { LegalContacts } from "@/components/site/LegalContacts";
import { LegalPage } from "@/components/site/LegalPage";
import { getSettings } from "@/lib/settings/store";

// Mentions légales : le nom et les coordonnées de l'éditrice viennent des
// réglages, jamais du texte (specs/06 §6.6).

export const dynamic = "force-dynamic";
export const metadata = { title: "Mentions légales" };

export default async function Page() {
  const settings = await getSettings();
  return (
    <LegalPage title="Mentions légales" raw={settings["legal.mentions"]}>
      <LegalContacts settings={settings} />
    </LegalPage>
  );
}
