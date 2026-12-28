import { LegalContacts } from "@/components/site/LegalContacts";
import { LegalPage } from "@/components/site/LegalPage";
import { getSettings } from "@/lib/settings/store";

// Politique de confidentialité (specs/06 §6.6). Le responsable du traitement
// et le moyen de contact viennent des réglages (specs/09 T8.4).

export const dynamic = "force-dynamic";
export const metadata = { title: "Politique de confidentialité" };

export default async function Page() {
  const settings = await getSettings();
  return (
    <LegalPage title="Politique de confidentialité" raw={settings["legal.privacy"]}>
      <LegalContacts settings={settings} />
    </LegalPage>
  );
}
