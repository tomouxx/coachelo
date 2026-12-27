import { contactLinks } from "@/components/site/contact-links";
import { LegalPage } from "@/components/site/LegalPage";
import { getSettings } from "@/lib/settings/store";

// Mentions légales : les coordonnées de l'éditrice viennent des réglages de
// contact, jamais du texte (specs/06 §6.6).

export const dynamic = "force-dynamic";
export const metadata = { title: "Mentions légales" };

export default async function Page() {
  const settings = await getSettings();
  const contacts = contactLinks(settings);
  return (
    <LegalPage title="Mentions légales" raw={settings["legal.mentions"]}>
      {contacts.length > 0 && (
        <section aria-labelledby="coordonnees" className="card mt-10 p-6 sm:p-8">
          <h2 id="coordonnees" className="type-label text-terracotta-deep">
            Coordonnées
          </h2>
          <ul className="mt-4 space-y-2">
            {contacts.map((c) => (
              <li key={c.kind}>
                {c.href ? (
                  <a href={c.href} className="text-terracotta-deep underline-offset-2 hover:underline">
                    {c.label}
                  </a>
                ) : (
                  c.label
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </LegalPage>
  );
}
